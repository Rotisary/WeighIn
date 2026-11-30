from decimal import Decimal

import pytest

from farmers.models import Farmer
from payments.services import create_payment, mark_payment_paid

pytestmark = pytest.mark.django_db


def summary_url(farmer_id):
    return f"/api/v1/farmers/{farmer_id}/summary/"


def test_a_farmer_without_deliveries_has_zero_totals(api_client, admin_user, farmer):
    api_client.force_authenticate(admin_user)

    response = api_client.get(summary_url(farmer.pk))

    assert response.status_code == 200
    assert response.data == {
        "farmer": {
            "id": farmer.pk,
            "farmer_code": "FARM-2026-00001",
            "full_name": "John Okafor",
            "phone_number": "+2348031234567",
        },
        "delivery_count": 0,
        "quantity_supplied": "0.00",
        "quantity_accepted": "0.00",
        "payments": {
            "pending_count": 0,
            "pending_amount": "0.00",
            "paid_count": 0,
            "paid_amount": "0.00",
        },
    }


def test_totals_count_each_stage_of_the_workflow(
    api_client,
    admin_user,
    farmer,
    make_delivery,
    make_weighed_delivery,
    make_assessed_delivery,
    make_stored_delivery,
):
    make_delivery()  # registered: counted, no weight yet
    make_weighed_delivery(gross="3000.00", tare="500.00")  # 2500 supplied, not accepted
    rejected = make_assessed_delivery(result="FAILED", gross="2000.00", tare="200.00")  # 1800
    accepted = make_assessed_delivery(gross="6000.00", tare="1500.00")  # 4500 accepted
    stored = make_stored_delivery(gross="5000.00", tare="500.00")  # 4500 accepted

    pending = create_payment(delivery=accepted, user=admin_user, price_per_unit=Decimal("500.00"))
    paid = create_payment(delivery=stored, user=admin_user, price_per_unit=Decimal("400.00"))
    mark_payment_paid(payment=paid)
    assert rejected.status == "REJECTED" and pending.status == "PENDING"
    api_client.force_authenticate(admin_user)

    data = api_client.get(summary_url(farmer.pk)).data

    assert data["delivery_count"] == 5
    assert data["quantity_supplied"] == "13300.00"
    assert data["quantity_accepted"] == "9000.00"
    assert data["payments"] == {
        "pending_count": 1,
        "pending_amount": "2250000.00",
        "paid_count": 1,
        "paid_amount": "1800000.00",
    }


def test_other_farmers_deliveries_are_not_counted(
    api_client, admin_user, farmer, make_weighed_delivery
):
    other = Farmer.objects.create(
        farmer_code="FARM-2026-00002",
        first_name="Aisha",
        last_name="Bello",
        phone_number="+2349011112222",
        gender=Farmer.Gender.FEMALE,
        state="Kano",
        lga="Dala",
        address="Dala",
    )
    make_weighed_delivery(farmer=other)
    api_client.force_authenticate(admin_user)

    data = api_client.get(summary_url(farmer.pk)).data

    assert data["delivery_count"] == 0
    assert data["quantity_supplied"] == "0.00"


@pytest.mark.parametrize("role_fixture", ["receiving_officer", "quality_inspector"])
def test_summary_is_admin_only(request, api_client, farmer, role_fixture):
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    assert api_client.get(summary_url(farmer.pk)).status_code == 403


def test_summary_for_an_unknown_farmer_is_404(api_client, admin_user):
    api_client.force_authenticate(admin_user)

    assert api_client.get(summary_url(99999)).status_code == 404
