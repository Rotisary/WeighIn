import pytest
from django.utils import timezone

from payments.models import FarmerPayment

pytestmark = pytest.mark.django_db

PAYMENTS_URL = "/api/v1/payments/"
YEAR = timezone.now().year


def payment_url(reference):
    return f"{PAYMENTS_URL}{reference}/"


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


@pytest.fixture
def create(admin_client):
    def _create(delivery, price="500", **extra):
        body = {"delivery": delivery.delivery_reference, "price_per_unit": price, **extra}
        return admin_client.post(PAYMENTS_URL, body, format="json")

    return _create


def test_admin_creates_a_payment_with_a_calculated_total(create, make_assessed_delivery):
    delivery = make_assessed_delivery()

    response = create(
        delivery, total_amount="1.00", accepted_quantity="1", status="PAID", remarks="Season 1"
    )

    assert response.status_code == 201
    assert response.data["payment_reference"] == f"PAY-{YEAR}-00001"
    assert response.data["delivery_reference"] == delivery.delivery_reference
    assert response.data["accepted_quantity"] == "4500.00"
    assert response.data["price_per_unit"] == "500.00"
    assert response.data["total_amount"] == "2250000.00"
    assert response.data["status"] == "PENDING"
    assert response.data["payment_date"] is None
    assert response.data["farmer"]["id"] == delivery.farmer_id


def test_rejected_delivery_cannot_be_paid(create, make_assessed_delivery):
    response = create(make_assessed_delivery(result="FAILED"))

    assert response.status_code == 409
    assert response.data["error"]["code"] == "workflow_conflict"
    assert not FarmerPayment.objects.exists()


def test_unknown_delivery_reference_is_rejected(admin_client):
    response = admin_client.post(
        PAYMENTS_URL, {"delivery": "DEL-1999-99999", "price_per_unit": "500"}, format="json"
    )

    assert response.status_code == 400
    assert "delivery" in response.data["error"]["details"]


@pytest.mark.parametrize("price", ["0", "-1"])
def test_price_must_be_positive(create, make_assessed_delivery, price):
    response = create(make_assessed_delivery(), price=price)

    assert response.status_code == 400
    assert "price_per_unit" in response.data["error"]["details"]


def test_list_filters_and_search(admin_client, create, make_assessed_delivery, make_user):
    first = create(make_assessed_delivery()).data
    second = create(make_assessed_delivery()).data
    admin_client.post(f"{payment_url(second['payment_reference'])}mark-paid/")

    def references(params):
        return [p["payment_reference"] for p in admin_client.get(PAYMENTS_URL, params).data["results"]]

    assert references({"status": "PENDING"}) == [first["payment_reference"]]
    assert references({"status": "PAID"}) == [second["payment_reference"]]
    assert references({"search": first["delivery_reference"]}) == [first["payment_reference"]]
    assert len(references({"farmer": first["farmer"]["id"]})) == 2


def test_retrieve_by_payment_reference(admin_client, create, make_assessed_delivery):
    reference = create(make_assessed_delivery()).data["payment_reference"]

    response = admin_client.get(payment_url(reference))

    assert response.status_code == 200
    assert response.data["total_amount"] == "2250000.00"


def test_mark_paid(admin_client, create, make_assessed_delivery):
    reference = create(make_assessed_delivery()).data["payment_reference"]

    response = admin_client.post(f"{payment_url(reference)}mark-paid/")

    assert response.status_code == 200
    assert response.data["status"] == "PAID"
    assert response.data["payment_date"] == timezone.localdate().isoformat()


def test_mark_paid_twice_is_a_conflict(admin_client, create, make_assessed_delivery):
    reference = create(make_assessed_delivery()).data["payment_reference"]
    admin_client.post(f"{payment_url(reference)}mark-paid/")

    response = admin_client.post(f"{payment_url(reference)}mark-paid/")

    assert response.status_code == 409


def test_summary_totals(admin_client, create, make_assessed_delivery):
    create(make_assessed_delivery())
    create(make_assessed_delivery(gross="3000", tare="1000"))
    paid = create(make_assessed_delivery(gross="2000", tare="1000")).data["payment_reference"]
    admin_client.post(f"{payment_url(paid)}mark-paid/")

    response = admin_client.get(f"{PAYMENTS_URL}summary/")

    assert response.status_code == 200
    assert response.data == {
        "pending_count": 2,
        "pending_amount": "3250000.00",
        "paid_count": 1,
        "paid_amount": "500000.00",
    }


def test_summary_honours_the_farmer_filter(admin_client, create, make_assessed_delivery, farmer):
    from farmers.models import Farmer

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
    create(make_assessed_delivery())
    create(make_assessed_delivery(gross="3000", tare="1000", farmer=other))

    response = admin_client.get(f"{PAYMENTS_URL}summary/", {"farmer": other.pk})

    assert response.data["pending_count"] == 1
    assert response.data["pending_amount"] == "1000000.00"


@pytest.mark.parametrize("role_fixture", ["receiving_officer", "quality_inspector"])
def test_payments_are_admin_only(request, api_client, admin_client, create, make_assessed_delivery, role_fixture):
    delivery = make_assessed_delivery()
    reference = create(delivery).data["payment_reference"]
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    assert api_client.get(PAYMENTS_URL).status_code == 403
    assert api_client.post(PAYMENTS_URL, {"delivery": delivery.delivery_reference, "price_per_unit": "1"}, format="json").status_code == 403
    assert api_client.post(f"{payment_url(reference)}mark-paid/").status_code == 403
    assert api_client.get(f"{PAYMENTS_URL}summary/").status_code == 403


def test_anonymous_is_rejected(api_client):
    assert api_client.get(PAYMENTS_URL).status_code == 401


def test_payments_cannot_be_edited_or_deleted(admin_client, create, make_assessed_delivery):
    url = payment_url(create(make_assessed_delivery()).data["payment_reference"])

    assert admin_client.patch(url, {"total_amount": "1"}, format="json").status_code == 405
    assert admin_client.put(url, {}, format="json").status_code == 405
    assert admin_client.delete(url).status_code == 405


# Farmer payment history


def test_admin_views_a_farmers_payment_history(admin_client, create, make_assessed_delivery, farmer):
    from farmers.models import Farmer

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
    own = create(make_assessed_delivery()).data["payment_reference"]
    create(make_assessed_delivery(farmer=other))

    response = admin_client.get(f"/api/v1/farmers/{farmer.pk}/payments/")

    assert response.status_code == 200
    assert [p["payment_reference"] for p in response.data["results"]] == [own]


def test_farmer_payment_history_is_admin_only(api_client, receiving_officer, farmer):
    api_client.force_authenticate(receiving_officer)

    assert api_client.get(f"/api/v1/farmers/{farmer.pk}/payments/").status_code == 403
