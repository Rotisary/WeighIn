from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from agriculture.models import Unit
from common.exceptions import WorkflowError
from deliveries.models import Delivery
from deliveries.services import change_status

from .models import Warehouse, WarehouseIntake


def deactivate_warehouse(warehouse: Warehouse) -> Warehouse:
    if warehouse.is_active:
        warehouse.is_active = False
        warehouse.save(update_fields=["is_active", "updated_at"])
    return warehouse


@transaction.atomic
def record_warehouse_intake(
    *,
    delivery: Delivery,
    user,
    warehouse: Warehouse,
    quantity_stored,
    unit: str = Unit.KG,
    storage_date=None,
    remarks: str = "",
) -> WarehouseIntake:
    """Store an accepted delivery in a warehouse and mark it STORED."""
    delivery = Delivery.objects.select_for_update().get(pk=delivery.pk)
    if delivery.status != Delivery.Status.ACCEPTED:
        raise WorkflowError("Only an accepted delivery can be stored.")

    net_weight = delivery.weighing.net_weight
    if quantity_stored > net_weight:
        raise ValidationError(
            {
                "quantity_stored": [
                    f"Quantity stored cannot exceed the delivery's net weight of {net_weight} kg."
                ]
            }
        )

    intake = WarehouseIntake.objects.create(
        delivery=delivery,
        warehouse=warehouse,
        quantity_stored=quantity_stored,
        unit=unit,
        stored_by=user,
        storage_date=storage_date or timezone.localdate(),
        remarks=remarks,
    )
    change_status(delivery=delivery, new_status=Delivery.Status.STORED, user=user)
    return intake
