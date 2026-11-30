from decimal import Decimal

from django.db import transaction
from django.db.models import Count, Q, Sum

from common.references import next_reference
from deliveries.models import QualityAssessment
from payments.services import payment_totals

from .models import Farmer


@transaction.atomic
def register_farmer(**data) -> Farmer:
    farmer_code = next_reference(Farmer, "farmer_code", "FARM")
    return Farmer.objects.create(farmer_code=farmer_code, **data)


def deactivate_farmer(farmer: Farmer) -> Farmer:
    if farmer.is_active:
        farmer.is_active = False
        farmer.save(update_fields=["is_active", "updated_at"])
    return farmer


def farmer_summary(farmer: Farmer) -> dict:
    """Delivery and payment totals for one farmer (the admin farmer page)."""
    passed = Q(quality_assessment__assessment_result=QualityAssessment.Result.PASSED)
    totals = farmer.deliveries.aggregate(
        delivery_count=Count("id"),
        quantity_supplied=Sum("weighing__net_weight"),
        quantity_accepted=Sum("weighing__net_weight", filter=passed),
    )
    return {
        "farmer": farmer,
        "delivery_count": totals["delivery_count"],
        "quantity_supplied": totals["quantity_supplied"] or Decimal("0"),
        "quantity_accepted": totals["quantity_accepted"] or Decimal("0"),
        "payments": payment_totals(farmer.payments.all()),
    }
