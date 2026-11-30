import pytest
from django.utils import timezone

from deliveries.models import Delivery
from deliveries.services import change_status

pytestmark = pytest.mark.django_db

DELIVERIES_URL = "/api/v1/deliveries/"
YEAR = timezone.now().year
Status = Delivery.Status


def delivery_url(delivery):
    return f"{DELIVERIES_URL}{delivery.delivery_reference}/"


def delivery_payload(farmer, crop, **overrides):
    payload = {
        "farmer": farmer.pk,
        "crop": crop.pk,
        "estimated_quantity": "4500.00",
        "delivery_location": "Zaria collection centre",
    }
    payload.update(overrides)
    return payload


def set_status(delivery, status):
    """Put a delivery in a later status for visibility tests (bypasses the workflow)."""
    Delivery.objects.filter(pk=delivery.pk).update(status=status)


@pytest.fixture
def officer_client(api_client, receiving_officer):
    api_client.force_authenticate(receiving_officer)
    return api_client


@pytest.fixture
def other_officer(make_user):
    return make_user("RECEIVING_OFFICER", email="other.receiver@example.com")


# Registration


def test_receiving_officer_registers_a_delivery(officer_client, farmer, crop, receiving_officer):
    response = officer_client.post(DELIVERIES_URL, delivery_payload(farmer, crop), format="json")

    assert response.status_code == 201
    assert response.data["delivery_reference"] == f"DEL-{YEAR}-00001"
    assert response.data["status"] == "REGISTERED"
    assert response.data["received_by"]["id"] == receiving_officer.pk
    assert response.data["farmer"]["farmer_code"] == farmer.farmer_code
    assert response.data["crop"]["name"] == "Maize"
    assert response.data["estimated_quantity"] == "4500.00"


def test_status_and_officer_cannot_be_set_by_the_client(
    officer_client, farmer, crop, receiving_officer, other_officer
):
    payload = delivery_payload(farmer, crop, status="ACCEPTED", received_by=other_officer.pk)

    response = officer_client.post(DELIVERIES_URL, payload, format="json")

    assert response.data["status"] == "REGISTERED"
    assert response.data["received_by"]["id"] == receiving_officer.pk


def test_inactive_farmer_is_rejected(officer_client, farmer, crop):
    farmer.is_active = False
    farmer.save()

    response = officer_client.post(DELIVERIES_URL, delivery_payload(farmer, crop), format="json")

    assert response.status_code == 400
    assert response.data["error"]["details"]["farmer"] == ["This farmer is inactive."]


def test_inactive_crop_is_rejected(officer_client, farmer, crop):
    crop.is_active = False
    crop.save()

    response = officer_client.post(DELIVERIES_URL, delivery_payload(farmer, crop), format="json")

    assert response.status_code == 400
    assert response.data["error"]["details"]["crop"] == ["This crop is inactive."]


def test_unknown_farmer_is_rejected(officer_client, farmer, crop):
    payload = delivery_payload(farmer, crop)
    payload["farmer"] = 99999

    response = officer_client.post(DELIVERIES_URL, payload, format="json")

    assert response.status_code == 400
    assert "farmer" in response.data["error"]["details"]


@pytest.mark.parametrize("quantity", ["0", "-5"])
def test_quantity_must_be_greater_than_zero(officer_client, farmer, crop, quantity):
    response = officer_client.post(
        DELIVERIES_URL, delivery_payload(farmer, crop, estimated_quantity=quantity), format="json"
    )

    assert response.status_code == 400
    assert "estimated_quantity" in response.data["error"]["details"]
    assert Delivery.objects.count() == 0


@pytest.mark.parametrize("role_fixture", ["admin_user", "quality_inspector"])
def test_only_receiving_officers_register_deliveries(request, api_client, farmer, crop, role_fixture):
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    response = api_client.post(DELIVERIES_URL, delivery_payload(farmer, crop), format="json")

    assert response.status_code == 403


# Visibility


def test_receiving_officer_sees_own_and_accepted_deliveries(
    officer_client, make_delivery, other_officer
):
    own = make_delivery()
    others_registered = make_delivery(user=other_officer)
    others_accepted = make_delivery(user=other_officer)
    set_status(others_accepted, Status.ACCEPTED)

    response = officer_client.get(DELIVERIES_URL)

    references = {delivery["delivery_reference"] for delivery in response.data["results"]}
    assert references == {own.delivery_reference, others_accepted.delivery_reference}
    assert officer_client.get(delivery_url(others_registered)).status_code == 404


def test_quality_inspector_sees_only_deliveries_awaiting_inspection(
    api_client, make_delivery, quality_inspector
):
    make_delivery()
    waiting = make_delivery()
    set_status(waiting, Status.AWAITING_INSPECTION)
    api_client.force_authenticate(quality_inspector)

    response = api_client.get(DELIVERIES_URL)

    assert [d["delivery_reference"] for d in response.data["results"]] == [
        waiting.delivery_reference
    ]


def test_admin_sees_all_and_filters(api_client, admin_user, make_delivery, other_officer, crop):
    from agriculture.models import Crop

    rice = Crop.objects.create(name="Rice", category="Cereal")
    first = make_delivery(delivery_date="2026-01-10")
    second = make_delivery(user=other_officer, crop=rice, delivery_date="2026-02-20")
    set_status(second, Status.REJECTED)
    api_client.force_authenticate(admin_user)

    def references(params):
        response = api_client.get(DELIVERIES_URL, params)
        return [d["delivery_reference"] for d in response.data["results"]]

    assert len(references({})) == 2
    assert references({"status": "REJECTED"}) == [second.delivery_reference]
    assert references({"crop": crop.pk}) == [first.delivery_reference]
    assert references({"received_by": other_officer.pk}) == [second.delivery_reference]
    assert references({"farmer": first.farmer_id, "status": "REGISTERED"}) == [
        first.delivery_reference
    ]
    assert references(
        {"delivery_date_after": "2026-02-01", "delivery_date_before": "2026-02-28"}
    ) == [second.delivery_reference]
    assert references({"search": first.delivery_reference}) == [first.delivery_reference]


def test_retrieve_by_reference(officer_client, make_delivery):
    delivery = make_delivery()

    response = officer_client.get(delivery_url(delivery))

    assert response.status_code == 200
    assert response.data["id"] == delivery.pk


# Timeline


def test_timeline_lists_status_history(officer_client, make_delivery, receiving_officer):
    delivery = make_delivery()
    change_status(delivery=delivery, new_status=Status.WEIGHED, user=receiving_officer)

    response = officer_client.get(f"{delivery_url(delivery)}timeline/")

    assert response.status_code == 200
    assert [(e["from_status"], e["to_status"]) for e in response.data] == [
        (None, "REGISTERED"),
        ("REGISTERED", "WEIGHED"),
    ]
    assert response.data[0]["changed_by"]["id"] == receiving_officer.pk


# Method and auth rules


def test_deliveries_cannot_be_edited_or_deleted(officer_client, make_delivery):
    url = delivery_url(make_delivery())

    assert officer_client.patch(url, {"remarks": "x"}, format="json").status_code == 405
    assert officer_client.put(url, {}, format="json").status_code == 405
    assert officer_client.delete(url).status_code == 405


def test_anonymous_is_rejected(api_client):
    assert api_client.get(DELIVERIES_URL).status_code == 401


def test_quality_inspector_also_sees_deliveries_they_assessed(
    api_client, make_assessed_delivery, quality_inspector, make_user
):
    assessed = make_assessed_delivery()
    api_client.force_authenticate(quality_inspector)

    response = api_client.get(DELIVERIES_URL)

    assert [d["delivery_reference"] for d in response.data["results"]] == [
        assessed.delivery_reference
    ]
    api_client.force_authenticate(make_user("QUALITY_INSPECTOR"))
    assert api_client.get(DELIVERIES_URL).data["count"] == 0


def test_net_weight_is_null_until_the_delivery_is_weighed(api_client, admin_user, make_delivery):
    delivery = make_delivery()
    api_client.force_authenticate(admin_user)

    listed = api_client.get(DELIVERIES_URL).data["results"][0]
    detail = api_client.get(delivery_url(delivery)).data

    assert listed["net_weight"] is None
    assert detail["net_weight"] is None


def test_net_weight_shows_the_weighed_net_weight(
    api_client, admin_user, farmer, make_weighed_delivery
):
    delivery = make_weighed_delivery(gross="6000.00", tare="1500.00")
    api_client.force_authenticate(admin_user)

    listed = api_client.get(DELIVERIES_URL).data["results"][0]
    detail = api_client.get(delivery_url(delivery)).data
    history = api_client.get(f"/api/v1/farmers/{farmer.pk}/deliveries/").data["results"][0]

    assert listed["net_weight"] == "4500.00"
    assert detail["net_weight"] == "4500.00"
    assert history["net_weight"] == "4500.00"


def test_net_weight_cannot_be_sent_when_registering(officer_client, farmer, crop):
    response = officer_client.post(
        DELIVERIES_URL, delivery_payload(farmer, crop, net_weight="9999.00"), format="json"
    )

    assert response.status_code == 201
    assert response.data["net_weight"] is None


def test_listing_deliveries_does_not_query_weighing_per_row(
    api_client, admin_user, make_weighed_delivery, django_assert_max_num_queries
):
    for _ in range(5):
        make_weighed_delivery()
    api_client.force_authenticate(admin_user)

    with django_assert_max_num_queries(4):
        response = api_client.get(DELIVERIES_URL)

    assert len(response.data["results"]) == 5
