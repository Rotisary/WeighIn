from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction
from django.db.models import Count, Q, Sum
from django.utils import timezone

from common.exceptions import WorkflowError
from common.references import next_reference
from deliveries.models import Delivery

from .models import FarmerPayment

PAYABLE_STATUSES = [Delivery.Status.ACCEPTED, Delivery.Status.STORED]


def calculate_total(accepted_quantity: Decimal, price_per_unit: Decimal) -> Decimal:
    return (accepted_quantity * price_per_unit).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


@transaction.atomic
def create_payment(*, delivery: Delivery, user, price_per_unit: Decimal, remarks: str = "") -> FarmerPayment:
    delivery = Delivery.objects.select_for_update().get(pk=delivery.pk)
    if delivery.status not in PAYABLE_STATUSES:
        raise WorkflowError("Payments can only be created for accepted or stored deliveries.")
    if FarmerPayment.objects.filter(delivery=delivery).exists():
        raise WorkflowError("This delivery already has a payment record.")

    accepted_quantity = delivery.weighing.net_weight
    return FarmerPayment.objects.create(
        payment_reference=next_reference(FarmerPayment, "payment_reference", "PAY"),
        delivery=delivery,
        farmer=delivery.farmer,
        accepted_quantity=accepted_quantity,
        price_per_unit=price_per_unit,
        total_amount=calculate_total(accepted_quantity, price_per_unit),
        remarks=remarks,
        created_by=user,
    )


@transaction.atomic
def mark_payment_paid(*, payment: FarmerPayment) -> FarmerPayment:
    """Record that the farmer was paid outside WeighIn. No money is transferred."""
    payment = FarmerPayment.objects.select_for_update().get(pk=payment.pk)
    if payment.status != FarmerPayment.Status.PENDING:
        raise WorkflowError("This payment is already marked as paid.")

    payment.status = FarmerPayment.Status.PAID
    payment.payment_date = timezone.localdate()
    payment.save(update_fields=["status", "payment_date", "updated_at"])
    return payment


def payment_totals(payments) -> dict:
    """Counts and amounts of pending (outstanding) and paid payments in a queryset."""
    pending = Q(status=FarmerPayment.Status.PENDING)
    paid = Q(status=FarmerPayment.Status.PAID)
    totals = payments.aggregate(
        pending_count=Count("id", filter=pending),
        pending_amount=Sum("total_amount", filter=pending),
        paid_count=Count("id", filter=paid),
        paid_amount=Sum("total_amount", filter=paid),
    )
    totals["pending_amount"] = totals["pending_amount"] or Decimal("0")
    totals["paid_amount"] = totals["paid_amount"] or Decimal("0")
    return totals
