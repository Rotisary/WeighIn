from django.db import transaction
from django.utils import timezone

from agriculture.models import Unit
from common.exceptions import WorkflowError
from common.references import next_reference

from .models import Delivery, DeliveryStatusHistory

Status = Delivery.Status

# The only status changes the workflow allows.
ALLOWED_TRANSITIONS = {
    Status.REGISTERED: [Status.WEIGHED],
    Status.WEIGHED: [Status.AWAITING_INSPECTION],
    Status.AWAITING_INSPECTION: [Status.ACCEPTED, Status.REJECTED],
    Status.ACCEPTED: [Status.STORED],
    Status.REJECTED: [Status.RETURNED],
}


def change_status(*, delivery: Delivery, new_status: str, user, note: str = "") -> Delivery:
    """Move a delivery to a new status and record it in the status history.

    This is the only place that assigns `delivery.status`. Call it inside the
    transaction of the operation that causes the change.
    """
    if new_status not in ALLOWED_TRANSITIONS.get(delivery.status, []):
        raise WorkflowError(
            f"A delivery cannot move from {delivery.status} to {new_status}."
        )

    DeliveryStatusHistory.objects.create(
        delivery=delivery,
        from_status=delivery.status,
        to_status=new_status,
        changed_by=user,
        note=note,
    )
    delivery.status = new_status
    delivery.save(update_fields=["status", "updated_at"])
    return delivery


@transaction.atomic
def register_delivery(
    *,
    user,
    farmer,
    crop,
    estimated_quantity,
    delivery_location: str,
    delivery_date=None,
    unit: str = Unit.KG,
    remarks: str = "",
) -> Delivery:
    delivery = Delivery.objects.create(
        delivery_reference=next_reference(Delivery, "delivery_reference", "DEL"),
        farmer=farmer,
        crop=crop,
        delivery_date=delivery_date or timezone.localdate(),
        estimated_quantity=estimated_quantity,
        unit=unit,
        delivery_location=delivery_location,
        remarks=remarks,
        received_by=user,
    )
    DeliveryStatusHistory.objects.create(
        delivery=delivery,
        from_status=None,
        to_status=Status.REGISTERED,
        changed_by=user,
    )
    return delivery
