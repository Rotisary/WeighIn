from decimal import Decimal

import pytest

from reports.statistics import (
    deliveries_by_date,
    deliveries_in_period,
    inventory_by_crop,
    overview_totals,
    stats_by_crop,
    stats_by_status,
    top_farmers,
)

pytestmark = pytest.mark.django_db


def test_overview_totals(sample_deliveries):
    totals = overview_totals(deliveries_in_period())

    assert totals == {
        "total_farmers": 2,
        "total_deliveries": 6,
        "awaiting_inspection": 1,
        "accepted_deliveries": 2,
        "rejected_deliveries": 2,
        "stored_deliveries": 1,
        "quantity_received": Decimal("8300.00"),
        "quantity_accepted": Decimal("6500.00"),
        "quantity_stored": Decimal("4500.00"),
        "pending_payments": 1,
        "outstanding_payment_amount": Decimal("200000.00"),
        "completed_payments": 1,
        "completed_payment_amount": Decimal("900000.00"),
    }


def test_stats_by_crop(sample_deliveries):
    rows = stats_by_crop(deliveries_in_period())

    assert [(r["crop"]["name"], r["delivery_count"], r["quantity_received"], r["quantity_accepted"]) for r in rows] == [
        ("Maize", 4, Decimal("5800.00"), Decimal("4500.00")),
        ("Rice", 2, Decimal("2500.00"), Decimal("2000.00")),
    ]


def test_stats_by_status_lists_every_status(sample_deliveries):
    assert stats_by_status(deliveries_in_period()) == [
        {"status": "REGISTERED", "count": 1},
        {"status": "WEIGHED", "count": 0},
        {"status": "AWAITING_INSPECTION", "count": 1},
        {"status": "ACCEPTED", "count": 1},
        {"status": "REJECTED", "count": 1},
        {"status": "STORED", "count": 1},
        {"status": "RETURNED", "count": 1},
    ]


def test_top_farmers_by_delivered_quantity(sample_deliveries):
    rows = top_farmers(deliveries_in_period())

    # John Okafor: 1000 + 4500 + 500 = 6000; Aisha Bello: 2000 + 300 = 2300
    assert [(r["farmer"]["full_name"], r["delivery_count"], r["total_quantity"]) for r in rows] == [
        ("John Okafor", 3, Decimal("6000.00")),
        ("Aisha Bello", 2, Decimal("2300.00")),
    ]


def test_inventory_by_crop(sample_deliveries):
    assert inventory_by_crop() == [
        {"crop": {"id": sample_deliveries["stored"].crop_id, "name": "Maize"}, "total_quantity": Decimal("4500.00")}
    ]


def test_date_range_limits_delivery_statistics(sample_deliveries):
    february = deliveries_in_period(date_from="2026-02-01", date_to="2026-02-28")

    totals = overview_totals(february)

    assert totals["total_deliveries"] == 2
    assert totals["quantity_received"] == Decimal("6500.00")
    assert totals["outstanding_payment_amount"] == Decimal("200000.00")
    assert totals["total_farmers"] == 2


def test_empty_database_gives_zeros(db):
    deliveries = deliveries_in_period()

    totals = overview_totals(deliveries)

    assert totals["total_deliveries"] == 0
    assert totals["quantity_received"] == Decimal("0")
    assert totals["outstanding_payment_amount"] == Decimal("0")
    assert stats_by_crop(deliveries) == []
    assert top_farmers(deliveries) == []
    assert inventory_by_crop() == []
    assert all(row["count"] == 0 for row in stats_by_status(deliveries))


def test_deliveries_by_date(sample_deliveries):
    rows = deliveries_by_date(deliveries_in_period())

    assert [(str(r["delivery_date"]), r["delivery_count"], r["quantity_received"]) for r in rows] == [
        ("2026-01-05", 1, Decimal("0")),
        ("2026-01-10", 1, Decimal("1000.00")),
        ("2026-02-01", 1, Decimal("2000.00")),
        ("2026-02-15", 1, Decimal("4500.00")),
        ("2026-03-01", 1, Decimal("500.00")),
        ("2026-03-10", 1, Decimal("300.00")),
    ]


def test_deliveries_by_date_groups_a_day_and_follows_the_period(sample_deliveries, make_weighed_delivery):
    make_weighed_delivery(gross="1250.50", tare="250", delivery_date="2026-02-15")

    rows = deliveries_by_date(deliveries_in_period(date_from="2026-02-01", date_to="2026-02-28"))

    assert [(str(r["delivery_date"]), r["delivery_count"], r["quantity_received"]) for r in rows] == [
        ("2026-02-01", 1, Decimal("2000.00")),
        ("2026-02-15", 2, Decimal("5500.50")),
    ]
