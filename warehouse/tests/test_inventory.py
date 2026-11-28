from decimal import Decimal

import pytest

from agriculture.models import Crop
from warehouse.models import Warehouse
from warehouse.services import record_warehouse_intake

pytestmark = pytest.mark.django_db


@pytest.fixture
def rice():
    return Crop.objects.create(name="Rice", category="Cereal")


@pytest.fixture
def store(make_assessed_delivery, admin_user):
    """Create an accepted delivery of `net` kg and store all of it."""

    def _store(warehouse, net, crop=None):
        fields = {"crop": crop} if crop else {}
        delivery = make_assessed_delivery(gross=str(Decimal(net) + 1000), tare="1000", **fields)
        record_warehouse_intake(
            delivery=delivery, user=admin_user, warehouse=warehouse, quantity_stored=Decimal(net)
        )
        return delivery

    return _store


def inventory(client, warehouse, **params):
    return client.get(f"/api/v1/warehouses/{warehouse.pk}/inventory/", params)


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


def test_inventory_totals_per_warehouse_and_crop(
    admin_client, store, warehouse, rice, make_assessed_delivery
):
    other = Warehouse.objects.create(name="Rice Store", location="Kano")
    store(warehouse, "4500")
    store(warehouse, "3000")
    store(warehouse, "1000", crop=rice)
    store(other, "2000")
    make_assessed_delivery(result="FAILED")

    response = inventory(admin_client, warehouse)

    assert response.status_code == 200
    assert response.data["warehouse"] == {"id": warehouse.pk, "name": "Main Maize Warehouse"}
    assert [(item["crop"]["name"], item["total_quantity"]) for item in response.data["items"]] == [
        ("Maize", "7500.00"),
        ("Rice", "1000.00"),
    ]
    other_items = inventory(admin_client, other).data["items"]
    assert [(item["crop"]["name"], item["total_quantity"]) for item in other_items] == [
        ("Maize", "2000.00")
    ]


def test_inventory_can_be_filtered_by_crop(admin_client, store, warehouse, rice):
    store(warehouse, "4500")
    store(warehouse, "1000", crop=rice)

    response = inventory(admin_client, warehouse, crop=rice.pk)

    assert [item["crop"]["name"] for item in response.data["items"]] == ["Rice"]


def test_rejected_and_returned_deliveries_never_count(
    admin_client, store, warehouse, make_assessed_delivery
):
    store(warehouse, "4500")
    make_assessed_delivery(result="FAILED")
    returned = make_assessed_delivery(result="FAILED")
    admin_client.post(f"/api/v1/deliveries/{returned.delivery_reference}/return/")

    items = inventory(admin_client, warehouse).data["items"]

    assert [(item["crop"]["name"], item["total_quantity"]) for item in items] == [("Maize", "4500.00")]


def test_empty_warehouse_has_no_items(admin_client, warehouse):
    assert inventory(admin_client, warehouse).data["items"] == []


def test_crop_filter_must_be_an_id(admin_client, warehouse):
    response = inventory(admin_client, warehouse, crop="maize")

    assert response.status_code == 400
    assert "crop" in response.data["error"]["details"]


def test_inventory_is_admin_only(api_client, warehouse, receiving_officer):
    api_client.force_authenticate(receiving_officer)

    assert inventory(api_client, warehouse).status_code == 403


def test_unknown_warehouse_is_404(admin_client):
    assert admin_client.get("/api/v1/warehouses/99999/inventory/").status_code == 404
