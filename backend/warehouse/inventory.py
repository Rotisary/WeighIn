"""Inventory is derived from warehouse intake records; there is no stock table."""

from django.db.models import Sum

from deliveries.models import Delivery

from .models import WarehouseIntake


def inventory_lines(*, warehouse=None, crop=None) -> list[dict]:
    """Total quantity stored per warehouse and crop, from STORED deliveries only."""
    intakes = WarehouseIntake.objects.filter(delivery__status=Delivery.Status.STORED)
    if warehouse is not None:
        intakes = intakes.filter(warehouse=warehouse)
    if crop is not None:
        intakes = intakes.filter(delivery__crop=crop)

    rows = (
        intakes.values(
            "warehouse_id",
            "warehouse__name",
            "delivery__crop_id",
            "delivery__crop__name",
            "delivery__crop__default_unit",
        )
        .annotate(total_quantity=Sum("quantity_stored"))
        .order_by("warehouse__name", "delivery__crop__name")
    )
    return [
        {
            "warehouse": {"id": row["warehouse_id"], "name": row["warehouse__name"]},
            "crop": {
                "id": row["delivery__crop_id"],
                "name": row["delivery__crop__name"],
                "default_unit": row["delivery__crop__default_unit"],
            },
            "total_quantity": row["total_quantity"],
        }
        for row in rows
    ]
