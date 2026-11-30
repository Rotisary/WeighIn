from django.db import transaction
from django.utils import timezone

from agriculture.models import Unit
from common.exceptions import WorkflowError
from common.references import next_reference

from .models import Delivery, DeliveryStatusHistory, QualityAssessment, WeighingRecord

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


@transaction.atomic
def record_weighing(
    *,
    delivery: Delivery,
    user,
    gross_weight,
    tare_weight,
    unit: str = Unit.KG,
    weighing_date=None,
    remarks: str = "",
) -> WeighingRecord:
    """Record the official weighing and make the delivery ready for inspection."""
    delivery = Delivery.objects.select_for_update().get(pk=delivery.pk)
    if delivery.status != Status.REGISTERED:
        raise WorkflowError("Only a registered delivery can be weighed.")

    weighing = WeighingRecord.objects.create(
        delivery=delivery,
        gross_weight=gross_weight,
        tare_weight=tare_weight,
        net_weight=gross_weight - tare_weight,
        unit=unit,
        weighed_by=user,
        weighing_date=weighing_date or timezone.localdate(),
        remarks=remarks,
    )
    change_status(delivery=delivery, new_status=Status.WEIGHED, user=user)
    change_status(
        delivery=delivery,
        new_status=Status.AWAITING_INSPECTION,
        user=user,
        note="Ready for quality inspection.",
    )
    return weighing


@transaction.atomic
def submit_quality_assessment(
    *,
    delivery: Delivery,
    user,
    moisture_content,
    foreign_matter_percentage,
    damaged_produce_percentage,
    quality_grade: str,
    assessment_result: str,
    remarks: str = "",
    inspection_date=None,
) -> QualityAssessment:
    """Record the inspector's decision and accept or reject the delivery."""
    delivery = Delivery.objects.select_for_update().get(pk=delivery.pk)
    if delivery.status == Status.REGISTERED:
        raise WorkflowError("This delivery has not been weighed yet.")
    if delivery.status != Status.AWAITING_INSPECTION:
        raise WorkflowError("Only a delivery awaiting inspection can be assessed.")

    assessment = QualityAssessment.objects.create(
        delivery=delivery,
        moisture_content=moisture_content,
        foreign_matter_percentage=foreign_matter_percentage,
        damaged_produce_percentage=damaged_produce_percentage,
        quality_grade=quality_grade,
        assessment_result=assessment_result,
        remarks=remarks,
        inspected_by=user,
        inspection_date=inspection_date or timezone.localdate(),
    )
    if assessment_result == QualityAssessment.Result.PASSED:
        new_status = Status.ACCEPTED
    else:
        new_status = Status.REJECTED
    change_status(delivery=delivery, new_status=new_status, user=user)
    return assessment


@transaction.atomic
def return_delivery(*, delivery: Delivery, user, remarks: str = "") -> Delivery:
    """Record that rejected produce was handed back to the farmer."""
    delivery = Delivery.objects.select_for_update().get(pk=delivery.pk)
    if delivery.status != Status.REJECTED:
        raise WorkflowError("Only a rejected delivery can be returned.")

    return change_status(delivery=delivery, new_status=Status.RETURNED, user=user, note=remarks)
