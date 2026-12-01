import pytest

pytestmark = pytest.mark.django_db

DASHBOARD_URL = "/api/v1/dashboard/overview/"


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


def test_dashboard_returns_every_section(admin_client, sample_deliveries):
    response = admin_client.get(DASHBOARD_URL)

    assert response.status_code == 200
    assert set(response.data) == {"period", "totals", "by_crop", "by_date", "by_status", "top_farmers", "inventory"}
    assert response.data["period"] == {"date_from": None, "date_to": None}
    totals = response.data["totals"]
    assert totals["total_deliveries"] == 6
    assert totals["quantity_received"] == "8300.00"
    assert totals["outstanding_payment_amount"] == "200000.00"
    assert totals["completed_payment_amount"] == "900000.00"
    assert response.data["by_crop"][0]["quantity_received"] == "5800.00"
    assert response.data["by_date"][0] == {"delivery_date": "2026-01-05", "delivery_count": 1, "quantity_received": "0.00"}
    assert len(response.data["by_date"]) == 6
    assert len(response.data["by_status"]) == 7
    assert response.data["top_farmers"][0]["total_quantity"] == "6000.00"
    assert response.data["inventory"][0]["total_quantity"] == "4500.00"


def test_dashboard_applies_the_date_range(admin_client, sample_deliveries):
    response = admin_client.get(DASHBOARD_URL, {"date_from": "2026-02-01", "date_to": "2026-02-28"})

    assert response.data["period"] == {"date_from": "2026-02-01", "date_to": "2026-02-28"}
    assert response.data["totals"]["total_deliveries"] == 2
    assert [row["delivery_date"] for row in response.data["by_date"]] == ["2026-02-01", "2026-02-15"]


def test_inverted_date_range_is_rejected(admin_client):
    response = admin_client.get(DASHBOARD_URL, {"date_from": "2026-03-01", "date_to": "2026-02-01"})

    assert response.status_code == 400
    assert "date_to" in response.data["error"]["details"]


def test_malformed_date_is_rejected(admin_client):
    response = admin_client.get(DASHBOARD_URL, {"date_from": "yesterday"})

    assert response.status_code == 400
    assert "date_from" in response.data["error"]["details"]


@pytest.mark.parametrize("role_fixture", ["receiving_officer", "quality_inspector"])
def test_dashboard_is_admin_only(request, api_client, role_fixture):
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    assert api_client.get(DASHBOARD_URL).status_code == 403


def test_anonymous_is_rejected(api_client):
    assert api_client.get(DASHBOARD_URL).status_code == 401
