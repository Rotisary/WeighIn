import pytest

from deliveries.models import Delivery
from warehouse.models import Warehouse, WarehouseIntake

pytestmark = pytest.mark.django_db

Status = Delivery.Status


def intake_url(delivery):
    return f"/api/v1/deliveries/{delivery.delivery_reference}/warehouse-intake/"


def intake_payload(warehouse, quantity="4500"):
    return {"warehouse": warehouse.pk, "quantity_stored": quantity}


@pytest.fixture
def officer_client(api_client, receiving_officer):
    api_client.force_authenticate(receiving_officer)
    return api_client


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


def test_storing_an_accepted_delivery_marks_it_stored(
    officer_client, make_assessed_delivery, warehouse, receiving_officer
):
    delivery = make_assessed_delivery()

    response = officer_client.post(intake_url(delivery), intake_payload(warehouse), format="json")

    assert response.status_code == 201
    assert response.data["delivery_status"] == "STORED"
    assert response.data["quantity_stored"] == "4500.00"
    assert response.data["warehouse"]["name"] == "Main Maize Warehouse"
    assert response.data["stored_by"]["id"] == receiving_officer.pk
    delivery.refresh_from_db()
    latest = delivery.status_history.last()
    assert (latest.from_status, latest.to_status) == (Status.ACCEPTED, Status.STORED)


def test_quantity_above_net_weight_is_rejected(officer_client, make_assessed_delivery, warehouse):
    delivery = make_assessed_delivery()

    response = officer_client.post(
        intake_url(delivery), intake_payload(warehouse, "4500.01"), format="json"
    )

    assert response.status_code == 400
    assert "quantity_stored" in response.data["error"]["details"]
    assert not WarehouseIntake.objects.exists()
    delivery.refresh_from_db()
    assert delivery.status == Status.ACCEPTED


def test_quantity_must_be_positive(officer_client, make_assessed_delivery, warehouse):
    response = officer_client.post(
        intake_url(make_assessed_delivery()), intake_payload(warehouse, "0"), format="json"
    )

    assert response.status_code == 400
    assert "quantity_stored" in response.data["error"]["details"]


def test_inactive_warehouse_is_rejected(officer_client, make_assessed_delivery):
    closed = Warehouse.objects.create(name="Old Store", location="Zaria", is_active=False)

    response = officer_client.post(
        intake_url(make_assessed_delivery()), intake_payload(closed), format="json"
    )

    assert response.status_code == 400
    assert response.data["error"]["details"]["warehouse"] == ["This warehouse is inactive."]


def test_rejected_delivery_cannot_be_stored(officer_client, make_assessed_delivery, warehouse):
    delivery = make_assessed_delivery(result="FAILED")

    response = officer_client.post(intake_url(delivery), intake_payload(warehouse), format="json")

    assert response.status_code == 409
    assert not WarehouseIntake.objects.exists()


def test_returned_delivery_cannot_be_stored(admin_client, make_assessed_delivery, warehouse):
    delivery = make_assessed_delivery(result="FAILED")
    admin_client.post(f"/api/v1/deliveries/{delivery.delivery_reference}/return/")

    response = admin_client.post(intake_url(delivery), intake_payload(warehouse), format="json")

    assert response.status_code == 409
    assert not WarehouseIntake.objects.exists()


def test_unassessed_delivery_cannot_be_stored(officer_client, make_delivery, warehouse):
    response = officer_client.post(
        intake_url(make_delivery()), intake_payload(warehouse), format="json"
    )

    assert response.status_code == 409


def test_a_delivery_is_stored_only_once(admin_client, make_assessed_delivery, warehouse):
    delivery = make_assessed_delivery()
    admin_client.post(intake_url(delivery), intake_payload(warehouse), format="json")

    response = admin_client.post(intake_url(delivery), intake_payload(warehouse), format="json")

    assert response.status_code == 409
    assert WarehouseIntake.objects.count() == 1


def test_officer_can_store_another_officers_accepted_delivery(
    api_client, make_assessed_delivery, warehouse, make_user
):
    delivery = make_assessed_delivery()
    api_client.force_authenticate(make_user("RECEIVING_OFFICER"))

    response = api_client.post(intake_url(delivery), intake_payload(warehouse), format="json")

    assert response.status_code == 201


def test_admin_can_store(admin_client, make_assessed_delivery, warehouse):
    response = admin_client.post(
        intake_url(make_assessed_delivery()), intake_payload(warehouse), format="json"
    )

    assert response.status_code == 201


def test_quality_inspector_cannot_store(api_client, make_assessed_delivery, warehouse, quality_inspector):
    api_client.force_authenticate(quality_inspector)

    response = api_client.post(
        intake_url(make_assessed_delivery()), intake_payload(warehouse), format="json"
    )

    assert response.status_code == 403


def test_intake_is_readable(admin_client, make_assessed_delivery, warehouse):
    delivery = make_assessed_delivery()
    admin_client.post(intake_url(delivery), intake_payload(warehouse, "4000"), format="json")

    response = admin_client.get(intake_url(delivery))

    assert response.status_code == 200
    assert response.data["quantity_stored"] == "4000.00"


def test_reading_intake_before_storage_is_404(admin_client, make_assessed_delivery):
    response = admin_client.get(intake_url(make_assessed_delivery()))

    assert response.status_code == 404
    assert response.data["error"]["message"] == "This delivery has not been stored yet."


# Intake history


def test_admin_views_a_warehouses_intake_history(admin_client, make_assessed_delivery, warehouse):
    stored = make_assessed_delivery()
    admin_client.post(intake_url(stored), intake_payload(warehouse, "4500"), format="json")
    other_warehouse = Warehouse.objects.create(name="Rice Store", location="Kano")
    elsewhere = make_assessed_delivery()
    admin_client.post(intake_url(elsewhere), intake_payload(other_warehouse), format="json")

    response = admin_client.get(f"/api/v1/warehouses/{warehouse.pk}/intakes/")

    assert response.status_code == 200
    assert response.data["count"] == 1
    entry = response.data["results"][0]
    assert entry["delivery_reference"] == stored.delivery_reference
    assert entry["farmer"]["farmer_code"] == stored.farmer.farmer_code
    assert entry["crop"]["name"] == "Maize"
    assert entry["quantity_stored"] == "4500.00"


def test_intake_history_is_admin_only(officer_client, warehouse):
    assert officer_client.get(f"/api/v1/warehouses/{warehouse.pk}/intakes/").status_code == 403
