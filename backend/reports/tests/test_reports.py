import csv
import io

import pytest

pytestmark = pytest.mark.django_db

REPORT_URL = "/api/v1/reports/deliveries/"
EXPORT_URL = "/api/v1/reports/deliveries/export/"


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


def rows_by_reference(response):
    return {row["delivery_reference"]: row for row in response.data["results"]}


def read_csv(response):
    return list(csv.reader(io.StringIO(response.content.decode("utf-8"))))


# Delivery report


def test_report_shows_every_workflow_outcome(admin_client, sample_deliveries):
    response = admin_client.get(REPORT_URL)

    assert response.status_code == 200
    assert response.data["count"] == 6
    rows = rows_by_reference(response)
    stored = rows[sample_deliveries["stored"].delivery_reference]
    assert stored["net_weight"] == "4500.00"
    assert stored["assessment_result"] == "PASSED"
    assert stored["status"] == "STORED"
    assert stored["warehouse"]["name"] == "Main Maize Warehouse"
    assert stored["payment_status"] == "PAID"
    assert stored["farmer"]["farmer_code"] == "FARM-2026-00001"
    registered = rows[sample_deliveries["registered"].delivery_reference]
    assert registered["net_weight"] is None
    assert registered["assessment_result"] is None
    assert registered["warehouse"] is None
    assert registered["payment_status"] is None


def test_report_filters(admin_client, sample_deliveries, rice, second_farmer):
    def references(params):
        return set(rows_by_reference(admin_client.get(REPORT_URL, params)))

    assert references({"status": "REJECTED"}) == {sample_deliveries["rejected"].delivery_reference}
    assert references({"crop": rice.pk}) == {
        sample_deliveries["accepted"].delivery_reference,
        sample_deliveries["rejected"].delivery_reference,
    }
    assert references({"farmer": second_farmer.pk}) == {
        sample_deliveries["accepted"].delivery_reference,
        sample_deliveries["returned"].delivery_reference,
    }
    assert references({"date_from": "2026-02-01", "date_to": "2026-02-28"}) == {
        sample_deliveries["accepted"].delivery_reference,
        sample_deliveries["stored"].delivery_reference,
    }


# CSV export


def test_export_is_a_csv_attachment_with_every_row(admin_client, sample_deliveries):
    response = admin_client.get(EXPORT_URL)

    assert response.status_code == 200
    assert response["Content-Type"] == "text/csv; charset=utf-8"
    assert response["Content-Disposition"] == 'attachment; filename="delivery-report.csv"'
    lines = read_csv(response)
    assert lines[0] == [
        "delivery_reference",
        "farmer_code",
        "farmer_name",
        "farmer_phone",
        "crop",
        "delivery_date",
        "net_weight",
        "assessment_result",
        "status",
        "warehouse",
        "payment_status",
    ]
    assert len(lines) == 7
    stored = next(line for line in lines if line[0] == sample_deliveries["stored"].delivery_reference)
    assert stored[1:] == [
        "FARM-2026-00001",
        "John Okafor",
        "+2348031234567",
        "Maize",
        "2026-02-15",
        "4500.00",
        "PASSED",
        "STORED",
        "Main Maize Warehouse",
        "PAID",
    ]


def test_export_honours_filters(admin_client, sample_deliveries):
    lines = read_csv(admin_client.get(EXPORT_URL, {"status": "STORED"}))

    assert [line[0] for line in lines[1:]] == [sample_deliveries["stored"].delivery_reference]


def test_export_neutralises_spreadsheet_formulas(admin_client, make_delivery, farmer):
    farmer.first_name = '=HYPERLINK("x")'
    farmer.save()
    make_delivery()

    lines = read_csv(admin_client.get(EXPORT_URL))

    assert lines[1][2] == '\'=HYPERLINK("x") Okafor'


@pytest.mark.parametrize("url", [REPORT_URL, EXPORT_URL])
def test_delivery_reports_are_admin_only(api_client, receiving_officer, url):
    assert api_client.get(url).status_code == 401

    api_client.force_authenticate(receiving_officer)
    assert api_client.get(url).status_code == 403


# Payments report

PAYMENTS_REPORT_URL = "/api/v1/reports/payments/"
INVENTORY_REPORT_URL = "/api/v1/reports/inventory/"


def test_payments_report_lists_payments_with_totals(admin_client, sample_deliveries):
    response = admin_client.get(PAYMENTS_REPORT_URL)

    assert response.status_code == 200
    assert response.data["count"] == 2
    assert response.data["summary"] == {
        "pending_count": 1,
        "pending_amount": "200000.00",
        "paid_count": 1,
        "paid_amount": "900000.00",
    }


def test_payments_report_totals_follow_the_filters(admin_client, sample_deliveries):
    response = admin_client.get(PAYMENTS_REPORT_URL, {"status": "PENDING"})

    assert [p["delivery_reference"] for p in response.data["results"]] == [
        sample_deliveries["accepted"].delivery_reference
    ]
    assert response.data["summary"]["pending_count"] == 1
    assert response.data["summary"]["paid_count"] == 0
    assert response.data["summary"]["paid_amount"] == "0.00"


# Inventory report


def test_inventory_report_lists_stock_per_warehouse_and_crop(
    admin_client, sample_deliveries, warehouse, make_assessed_delivery, rice, admin_user
):
    from decimal import Decimal

    from warehouse.models import Warehouse
    from warehouse.services import record_warehouse_intake

    rice_store = Warehouse.objects.create(name="Rice Store", location="Kano")
    rice_delivery = make_assessed_delivery(gross="1800", tare="1000", crop=rice)
    record_warehouse_intake(
        delivery=rice_delivery, user=admin_user, warehouse=rice_store, quantity_stored=Decimal("800")
    )

    everything = admin_client.get(INVENTORY_REPORT_URL)
    by_warehouse = admin_client.get(INVENTORY_REPORT_URL, {"warehouse": rice_store.pk})
    by_crop = admin_client.get(INVENTORY_REPORT_URL, {"crop": sample_deliveries["stored"].crop_id})

    assert everything.status_code == 200
    assert [(l["warehouse"]["name"], l["crop"]["name"], l["total_quantity"]) for l in everything.data] == [
        ("Main Maize Warehouse", "Maize", "4500.00"),
        ("Rice Store", "Rice", "800.00"),
    ]
    assert [l["warehouse"]["name"] for l in by_warehouse.data] == ["Rice Store"]
    assert [l["crop"]["name"] for l in by_crop.data] == ["Maize"]


def test_inventory_report_rejects_a_non_integer_warehouse(admin_client):
    response = admin_client.get(INVENTORY_REPORT_URL, {"warehouse": "main"})

    assert response.status_code == 400
    assert "warehouse" in response.data["error"]["details"]


@pytest.mark.parametrize("url", [PAYMENTS_REPORT_URL, INVENTORY_REPORT_URL])
def test_payment_and_inventory_reports_are_admin_only(api_client, receiving_officer, url):
    api_client.force_authenticate(receiving_officer)

    assert api_client.get(url).status_code == 403
