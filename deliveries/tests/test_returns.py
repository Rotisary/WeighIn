import pytest

from deliveries.models import Delivery

pytestmark = pytest.mark.django_db

Status = Delivery.Status


def return_url(delivery):
    return f"/api/v1/deliveries/{delivery.delivery_reference}/return/"


def test_officer_returns_their_rejected_delivery(api_client, make_assessed_delivery, receiving_officer):
    delivery = make_assessed_delivery(result="FAILED")
    api_client.force_authenticate(receiving_officer)

    response = api_client.post(return_url(delivery), {"remarks": "Collected by farmer"}, format="json")

    assert response.status_code == 200
    assert response.data["status"] == "RETURNED"
    timeline = api_client.get(f"/api/v1/deliveries/{delivery.delivery_reference}/timeline/").data
    assert (timeline[-1]["from_status"], timeline[-1]["to_status"], timeline[-1]["note"]) == (
        "REJECTED",
        "RETURNED",
        "Collected by farmer",
    )


def test_admin_returns_a_rejected_delivery(api_client, make_assessed_delivery, admin_user):
    delivery = make_assessed_delivery(result="FAILED")
    api_client.force_authenticate(admin_user)

    response = api_client.post(return_url(delivery))

    assert response.status_code == 200
    assert response.data["status"] == "RETURNED"


def test_only_rejected_deliveries_can_be_returned(
    api_client, make_delivery, make_assessed_delivery, admin_user
):
    registered = make_delivery()
    accepted = make_assessed_delivery()
    returned = make_assessed_delivery(result="FAILED")
    api_client.force_authenticate(admin_user)
    api_client.post(return_url(returned))

    for delivery, status in [
        (registered, Status.REGISTERED),
        (accepted, Status.ACCEPTED),
        (returned, Status.RETURNED),
    ]:
        response = api_client.post(return_url(delivery))
        assert response.status_code == 409
        delivery.refresh_from_db()
        assert delivery.status == status


def test_quality_inspector_cannot_return(api_client, make_assessed_delivery, quality_inspector):
    delivery = make_assessed_delivery(result="FAILED")
    api_client.force_authenticate(quality_inspector)

    assert api_client.post(return_url(delivery)).status_code == 403


def test_officer_cannot_return_another_officers_delivery(api_client, make_assessed_delivery, make_user):
    delivery = make_assessed_delivery(result="FAILED")
    api_client.force_authenticate(make_user("RECEIVING_OFFICER"))

    assert api_client.post(return_url(delivery)).status_code == 404


def test_anonymous_cannot_return(api_client, make_assessed_delivery):
    delivery = make_assessed_delivery(result="FAILED")

    assert api_client.post(return_url(delivery)).status_code == 401
