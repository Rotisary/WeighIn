"""Read-only statistics for the admin dashboard and reports.

Every function takes a queryset of deliveries (usually from
`deliveries_in_period`) so the same date range applies everywhere.
"""

from decimal import Decimal

from django.db.models import Count, Q, Sum

from deliveries.models import Delivery, QualityAssessment
from farmers.models import Farmer
from payments.models import FarmerPayment
from payments.services import payment_totals
from warehouse.inventory import inventory_lines

PASSED = Q(quality_assessment__assessment_result=QualityAssessment.Result.PASSED)
FAILED = Q(quality_assessment__assessment_result=QualityAssessment.Result.FAILED)
ZERO = Decimal("0")


def deliveries_in_period(date_from=None, date_to=None):
    deliveries = Delivery.objects.all()
    if date_from:
        deliveries = deliveries.filter(delivery_date__gte=date_from)
    if date_to:
        deliveries = deliveries.filter(delivery_date__lte=date_to)
    return deliveries


def overview_totals(deliveries) -> dict:
    totals = deliveries.aggregate(
        total_deliveries=Count("id"),
        awaiting_inspection=Count("id", filter=Q(status=Delivery.Status.AWAITING_INSPECTION)),
        accepted_deliveries=Count("id", filter=PASSED),
        rejected_deliveries=Count("id", filter=FAILED),
        stored_deliveries=Count("id", filter=Q(status=Delivery.Status.STORED)),
        quantity_received=Sum("weighing__net_weight"),
        quantity_accepted=Sum("weighing__net_weight", filter=PASSED),
        quantity_stored=Sum("warehouse_intake__quantity_stored"),
    )
    for key in ("quantity_received", "quantity_accepted", "quantity_stored"):
        totals[key] = totals[key] or ZERO

    payments = payment_totals(FarmerPayment.objects.filter(delivery__in=deliveries))
    totals.update(
        total_farmers=Farmer.objects.count(),
        pending_payments=payments["pending_count"],
        outstanding_payment_amount=payments["pending_amount"],
        completed_payments=payments["paid_count"],
        completed_payment_amount=payments["paid_amount"],
    )
    return totals


def stats_by_crop(deliveries) -> list[dict]:
    rows = (
        deliveries.values("crop_id", "crop__name")
        .annotate(
            delivery_count=Count("id"),
            quantity_received=Sum("weighing__net_weight"),
            quantity_accepted=Sum("weighing__net_weight", filter=PASSED),
        )
        .order_by("crop__name")
    )
    return [
        {
            "crop": {"id": row["crop_id"], "name": row["crop__name"]},
            "delivery_count": row["delivery_count"],
            "quantity_received": row["quantity_received"] or ZERO,
            "quantity_accepted": row["quantity_accepted"] or ZERO,
        }
        for row in rows
    ]


def deliveries_by_date(deliveries) -> list[dict]:
    """Delivery count and net weight per delivery date, for the deliveries-over-time chart."""
    rows = (
        deliveries.values("delivery_date")
        .annotate(delivery_count=Count("id"), quantity_received=Sum("weighing__net_weight"))
        .order_by("delivery_date")
    )
    return [
        {
            "delivery_date": row["delivery_date"],
            "delivery_count": row["delivery_count"],
            "quantity_received": row["quantity_received"] or ZERO,
        }
        for row in rows
    ]


def stats_by_status(deliveries) -> list[dict]:
    counts = dict(
        deliveries.values("status").annotate(count=Count("id")).values_list("status", "count")
    )
    return [{"status": status, "count": counts.get(status, 0)} for status in Delivery.Status.values]


def top_farmers(deliveries, limit: int = 10) -> list[dict]:
    rows = (
        deliveries.filter(weighing__isnull=False)
        .values("farmer_id", "farmer__farmer_code", "farmer__first_name", "farmer__last_name")
        .annotate(delivery_count=Count("id"), total_quantity=Sum("weighing__net_weight"))
        .order_by("-total_quantity", "farmer__farmer_code")[:limit]
    )
    return [
        {
            "farmer": {
                "id": row["farmer_id"],
                "farmer_code": row["farmer__farmer_code"],
                "full_name": f"{row['farmer__first_name']} {row['farmer__last_name']}",
            },
            "delivery_count": row["delivery_count"],
            "total_quantity": row["total_quantity"],
        }
        for row in rows
    ]


def inventory_by_crop() -> list[dict]:
    """Current stock per crop across all warehouses."""
    totals = {}
    for line in inventory_lines():
        crop = line["crop"]
        entry = totals.setdefault(
            crop["id"], {"crop": {"id": crop["id"], "name": crop["name"]}, "total_quantity": ZERO}
        )
        entry["total_quantity"] += line["total_quantity"]
    return sorted(totals.values(), key=lambda entry: entry["crop"]["name"])
