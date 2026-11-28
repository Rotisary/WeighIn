import pytest

from warehouse.models import Warehouse

pytestmark = pytest.mark.django_db

WAREHOUSES_URL = "/api/v1/warehouses/"


def warehouse_url(warehouse_id):
    return f"{WAREHOUSES_URL}{warehouse_id}/"


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


def test_admin_registers_a_warehouse(admin_client):
    response = admin_client.post(
        WAREHOUSES_URL,
        {"name": "Main Maize Warehouse", "location": "Zaria", "description": "Silo block A"},
        format="json",
    )

    assert response.status_code == 201
    assert response.data["is_active"] is True


def test_update_changes_location_but_not_status(admin_client, warehouse):
    response = admin_client.patch(
        warehouse_url(warehouse.pk), {"location": "Kaduna", "is_active": False}, format="json"
    )

    assert response.status_code == 200
    warehouse.refresh_from_db()
    assert warehouse.location == "Kaduna"
    assert warehouse.is_active is True


def test_admin_deactivates_a_warehouse(admin_client, warehouse):
    response = admin_client.post(f"{warehouse_url(warehouse.pk)}deactivate/")

    assert response.status_code == 200
    assert response.data["is_active"] is False


def test_put_and_delete_are_not_allowed(admin_client, warehouse):
    assert admin_client.put(warehouse_url(warehouse.pk), {}, format="json").status_code == 405
    assert admin_client.delete(warehouse_url(warehouse.pk)).status_code == 405


def test_receiving_officer_sees_only_active_warehouses(api_client, warehouse, receiving_officer):
    closed = Warehouse.objects.create(name="Old Store", location="Zaria", is_active=False)
    api_client.force_authenticate(receiving_officer)

    listed = api_client.get(WAREHOUSES_URL)

    assert [w["name"] for w in listed.data["results"]] == ["Main Maize Warehouse"]
    assert api_client.get(warehouse_url(closed.pk)).status_code == 404


def test_receiving_officer_cannot_change_warehouses(api_client, warehouse, receiving_officer):
    api_client.force_authenticate(receiving_officer)
    url = warehouse_url(warehouse.pk)

    assert api_client.post(WAREHOUSES_URL, {"name": "x", "location": "y"}, format="json").status_code == 403
    assert api_client.patch(url, {"location": "y"}, format="json").status_code == 403
    assert api_client.post(f"{url}deactivate/").status_code == 403


def test_quality_inspector_and_anonymous_are_rejected(api_client, warehouse, quality_inspector):
    assert api_client.get(WAREHOUSES_URL).status_code == 401

    api_client.force_authenticate(quality_inspector)
    assert api_client.get(WAREHOUSES_URL).status_code == 403
