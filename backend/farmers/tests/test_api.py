import pytest
from django.utils import timezone

from farmers.models import Farmer

pytestmark = pytest.mark.django_db

FARMERS_URL = "/api/v1/farmers/"
YEAR = timezone.now().year


def farmer_url(farmer_id):
    return f"{FARMERS_URL}{farmer_id}/"


def farmer_payload(**overrides):
    payload = {
        "first_name": "John",
        "last_name": "Okafor",
        "phone_number": "08031234567",
        "gender": "MALE",
        "state": "Kaduna",
        "lga": "Zaria",
        "address": "Samaru community",
    }
    payload.update(overrides)
    return payload


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


@pytest.fixture
def registered_farmer(admin_client):
    response = admin_client.post(FARMERS_URL, farmer_payload(), format="json")
    return Farmer.objects.get(pk=response.data["id"])


# Registration


def test_admin_registers_a_farmer(admin_client):
    response = admin_client.post(FARMERS_URL, farmer_payload(), format="json")

    assert response.status_code == 201
    assert response.data["farmer_code"] == f"FARM-{YEAR}-00001"
    assert response.data["phone_number"] == "+2348031234567"
    assert response.data["full_name"] == "John Okafor"
    assert response.data["is_active"] is True


def test_farmer_codes_increment(admin_client, registered_farmer):
    response = admin_client.post(
        FARMERS_URL, farmer_payload(phone_number="08099998888"), format="json"
    )

    assert response.data["farmer_code"] == f"FARM-{YEAR}-00002"


def test_duplicate_phone_in_another_format_is_rejected(admin_client, registered_farmer):
    response = admin_client.post(
        FARMERS_URL, farmer_payload(phone_number="+234 803 123 4567"), format="json"
    )

    assert response.status_code == 400
    assert "phone_number" in response.data["error"]["details"]
    assert Farmer.objects.count() == 1


def test_invalid_phone_is_rejected(admin_client):
    response = admin_client.post(FARMERS_URL, farmer_payload(phone_number="12345"), format="json")

    assert response.status_code == 400
    assert "phone_number" in response.data["error"]["details"]


def test_missing_required_field_is_rejected(admin_client):
    payload = farmer_payload()
    del payload["lga"]

    response = admin_client.post(FARMERS_URL, payload, format="json")

    assert response.status_code == 400
    assert "lga" in response.data["error"]["details"]


# Search, filter, update


@pytest.mark.parametrize("term", ["okafor", f"FARM-{YEAR}-00001", "8031234567"])
def test_search_by_name_code_and_phone(admin_client, registered_farmer, term):
    admin_client.post(
        FARMERS_URL,
        farmer_payload(first_name="Aisha", last_name="Bello", phone_number="09011112222"),
        format="json",
    )

    response = admin_client.get(FARMERS_URL, {"search": term})

    assert [farmer["last_name"] for farmer in response.data["results"]] == ["Okafor"]


def test_filter_by_state_and_lga_is_case_insensitive(admin_client, registered_farmer):
    admin_client.post(
        FARMERS_URL,
        farmer_payload(phone_number="09011112222", state="Kano", lga="Dala"),
        format="json",
    )

    by_state = admin_client.get(FARMERS_URL, {"state": "kaduna"})
    by_lga = admin_client.get(FARMERS_URL, {"lga": "DALA"})

    assert [farmer["state"] for farmer in by_state.data["results"]] == ["Kaduna"]
    assert [farmer["lga"] for farmer in by_lga.data["results"]] == ["Dala"]


def test_update_changes_details_but_not_code_or_status(admin_client, registered_farmer):
    response = admin_client.patch(
        farmer_url(registered_farmer.pk),
        {"address": "Basawa", "farmer_code": "FARM-1999-99999", "is_active": False},
        format="json",
    )

    assert response.status_code == 200
    registered_farmer.refresh_from_db()
    assert registered_farmer.address == "Basawa"
    assert registered_farmer.farmer_code == f"FARM-{YEAR}-00001"
    assert registered_farmer.is_active is True


def test_put_and_delete_are_not_allowed(admin_client, registered_farmer):
    assert admin_client.put(farmer_url(registered_farmer.pk), {}, format="json").status_code == 405
    assert admin_client.delete(farmer_url(registered_farmer.pk)).status_code == 405


# Deactivation


def test_admin_deactivates_a_farmer_who_stays_listed(admin_client, registered_farmer):
    response = admin_client.post(f"{farmer_url(registered_farmer.pk)}deactivate/")

    assert response.status_code == 200
    assert response.data["is_active"] is False
    listed = admin_client.get(FARMERS_URL, {"is_active": "false"})
    assert listed.data["count"] == 1


# Access control


def test_receiving_officer_can_look_up_active_farmers_only(
    api_client, admin_client, registered_farmer, receiving_officer
):
    inactive_id = admin_client.post(
        FARMERS_URL, farmer_payload(phone_number="09011112222"), format="json"
    ).data["id"]
    admin_client.post(f"{farmer_url(inactive_id)}deactivate/")
    api_client.force_authenticate(receiving_officer)

    listed = api_client.get(FARMERS_URL)

    assert listed.status_code == 200
    assert [farmer["id"] for farmer in listed.data["results"]] == [registered_farmer.pk]
    assert api_client.get(farmer_url(registered_farmer.pk)).status_code == 200
    assert api_client.get(farmer_url(inactive_id)).status_code == 404


def test_receiving_officer_cannot_change_farmers(api_client, registered_farmer, receiving_officer):
    api_client.force_authenticate(receiving_officer)
    url = farmer_url(registered_farmer.pk)

    assert api_client.post(FARMERS_URL, farmer_payload(), format="json").status_code == 403
    assert api_client.patch(url, {"address": "x"}, format="json").status_code == 403
    assert api_client.post(f"{url}deactivate/").status_code == 403


def test_quality_inspector_is_forbidden(api_client, registered_farmer, quality_inspector):
    api_client.force_authenticate(quality_inspector)

    assert api_client.get(FARMERS_URL).status_code == 403
    assert api_client.get(farmer_url(registered_farmer.pk)).status_code == 403


def test_anonymous_is_rejected(api_client):
    assert api_client.get(FARMERS_URL).status_code == 401


# Delivery history


def test_admin_views_a_farmers_delivery_history(api_client, admin_user, farmer, make_delivery):
    own_delivery = make_delivery()
    other_farmer = Farmer.objects.create(
        farmer_code="FARM-2026-00002",
        first_name="Aisha",
        last_name="Bello",
        phone_number="+2349011112222",
        gender=Farmer.Gender.FEMALE,
        state="Kano",
        lga="Dala",
        address="Dala",
    )
    make_delivery(farmer=other_farmer)
    api_client.force_authenticate(admin_user)

    response = api_client.get(f"{farmer_url(farmer.pk)}deliveries/")

    assert response.status_code == 200
    assert response.data["count"] == 1
    assert response.data["results"][0]["delivery_reference"] == own_delivery.delivery_reference


def test_delivery_history_is_admin_only(api_client, receiving_officer, farmer):
    api_client.force_authenticate(receiving_officer)

    assert api_client.get(f"{farmer_url(farmer.pk)}deliveries/").status_code == 403


def test_delivery_history_for_unknown_farmer_is_404(api_client, admin_user):
    api_client.force_authenticate(admin_user)

    assert api_client.get(f"{farmer_url(99999)}deliveries/").status_code == 404
