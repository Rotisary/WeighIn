"""The specification's acceptance scenarios (section 12), driven through the API.

Each user logs in with email and password and every step is an HTTP request,
so these tests exercise authentication, permissions and the workflow together.
"""

import pytest
from rest_framework.test import APIClient

from conftest import DEFAULT_PASSWORD
from deliveries.models import QualityAssessment, WeighingRecord
from payments.models import FarmerPayment

pytestmark = pytest.mark.django_db

API = "/api/v1"


def logged_in(user):
    client = APIClient()
    tokens = client.post(
        f"{API}/auth/login/", {"email": user.email, "password": DEFAULT_PASSWORD}, format="json"
    )
    assert tokens.status_code == 200
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens.data['access']}")
    return client


@pytest.fixture
def admin(admin_user):
    return logged_in(admin_user)


@pytest.fixture
def officer(receiving_officer):
    return logged_in(receiving_officer)


@pytest.fixture
def inspector(quality_inspector):
    return logged_in(quality_inspector)


def register_farmer(admin):
    response = admin.post(
        f"{API}/farmers/",
        {
            "first_name": "John",
            "last_name": "Okafor",
            "phone_number": "08031234567",
            "gender": "MALE",
            "state": "Kaduna",
            "lga": "Zaria",
            "address": "Samaru community",
        },
        format="json",
    )
    assert response.status_code == 201
    return response.data


def register_delivery(officer, farmer_id, crop):
    response = officer.post(
        f"{API}/deliveries/",
        {
            "farmer": farmer_id,
            "crop": crop.pk,
            "estimated_quantity": "4500",
            "delivery_location": "Zaria collection centre",
        },
        format="json",
    )
    assert response.status_code == 201
    assert response.data["status"] == "REGISTERED"
    return response.data["delivery_reference"]


def weigh(officer, reference, gross="6000", tare="1500"):
    return officer.post(
        f"{API}/deliveries/{reference}/weighing/",
        {"gross_weight": gross, "tare_weight": tare},
        format="json",
    )


def assess(client, reference, result="PASSED"):
    return client.post(
        f"{API}/deliveries/{reference}/quality-assessment/",
        {
            "moisture_content": "12",
            "foreign_matter_percentage": "2",
            "damaged_produce_percentage": "1",
            "quality_grade": "GRADE_A" if result == "PASSED" else "REJECTED",
            "assessment_result": result,
        },
        format="json",
    )


def create_payment(admin, reference, price="500"):
    return admin.post(
        f"{API}/payments/", {"delivery": reference, "price_per_unit": price}, format="json"
    )


def delivery_status(client, reference):
    return client.get(f"{API}/deliveries/{reference}/").data["status"]


def test_scenario_a_successful_produce_delivery(admin, officer, inspector, crop, warehouse):
    farmer = register_farmer(admin)
    reference = register_delivery(officer, farmer["id"], crop)

    weighing = weigh(officer, reference)
    assert weighing.status_code == 201
    assert weighing.data["net_weight"] == "4500.00"

    pending = inspector.get(f"{API}/quality-assessments/pending/").data["results"]
    assert [d["delivery_reference"] for d in pending] == [reference]

    assert assess(inspector, reference).status_code == 201
    assert delivery_status(admin, reference) == "ACCEPTED"

    intake = admin.post(
        f"{API}/deliveries/{reference}/warehouse-intake/",
        {"warehouse": warehouse.pk, "quantity_stored": "4500"},
        format="json",
    )
    assert intake.status_code == 201
    assert delivery_status(admin, reference) == "STORED"

    payment = create_payment(admin, reference)
    assert payment.status_code == 201
    assert payment.data["total_amount"] == "2250000.00"

    paid = admin.post(f"{API}/payments/{payment.data['payment_reference']}/mark-paid/")
    assert paid.status_code == 200
    assert paid.data["status"] == "PAID"
    assert paid.data["payment_date"] is not None


def test_scenario_b_rejected_produce_delivery(admin, officer, inspector, crop, warehouse):
    farmer = register_farmer(admin)
    reference = register_delivery(officer, farmer["id"], crop)
    assert weigh(officer, reference).status_code == 201

    assert assess(inspector, reference, result="FAILED").status_code == 201
    assert delivery_status(admin, reference) == "REJECTED"

    returned = officer.post(f"{API}/deliveries/{reference}/return/", {"remarks": "Collected"}, format="json")
    assert returned.status_code == 200
    assert returned.data["status"] == "RETURNED"

    inventory = admin.get(f"{API}/warehouses/{warehouse.pk}/inventory/").data
    assert inventory["items"] == []
    assert create_payment(admin, reference).status_code == 409


def test_scenario_c_invalid_weighing_operation(admin, officer, crop):
    farmer = register_farmer(admin)
    reference = register_delivery(officer, farmer["id"], crop)

    response = weigh(officer, reference, gross="1000", tare="1500")

    assert response.status_code == 400
    assert not WeighingRecord.objects.exists()
    assert delivery_status(officer, reference) == "REGISTERED"


def test_scenario_d_invalid_workflow_operation(admin, officer, inspector, crop):
    farmer = register_farmer(admin)
    reference = register_delivery(officer, farmer["id"], crop)

    response = assess(inspector, reference)

    assert response.status_code == 409
    assert not QualityAssessment.objects.exists()


def test_scenario_e_role_based_access_control(admin, officer, inspector, crop):
    farmer = register_farmer(admin)
    reference = register_delivery(officer, farmer["id"], crop)
    assert weigh(officer, reference).status_code == 201

    assert assess(officer, reference).status_code == 403
    assert not QualityAssessment.objects.exists()
    assert assess(inspector, reference).status_code == 201
    assert APIClient().get(f"{API}/deliveries/").status_code == 401


def test_scenario_f_payment_integrity(admin, officer, inspector, crop):
    farmer = register_farmer(admin)
    rejected = register_delivery(officer, farmer["id"], crop)
    accepted = register_delivery(officer, farmer["id"], crop)
    for reference, result in [(rejected, "FAILED"), (accepted, "PASSED")]:
        assert weigh(officer, reference).status_code == 201
        assert assess(inspector, reference, result=result).status_code == 201

    refused = create_payment(admin, rejected)
    assert refused.status_code == 409
    assert not FarmerPayment.objects.exists()

    payment = create_payment(admin, accepted)
    assert payment.status_code == 201
    assert payment.data["accepted_quantity"] == "4500.00"
    assert payment.data["total_amount"] == "2250000.00"

    paid = admin.post(f"{API}/payments/{payment.data['payment_reference']}/mark-paid/")
    assert paid.data["status"] == "PAID"
