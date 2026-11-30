from decimal import Decimal

from rest_framework import serializers

from accounts.serializers import UserSummarySerializer
from deliveries.models import Delivery
from farmers.serializers import FarmerSummarySerializer

from .models import FarmerPayment


class FarmerPaymentSerializer(serializers.ModelSerializer):
    delivery_reference = serializers.CharField(source="delivery.delivery_reference", read_only=True)
    farmer = FarmerSummarySerializer(read_only=True)
    created_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = FarmerPayment
        fields = [
            "id",
            "payment_reference",
            "delivery_reference",
            "farmer",
            "accepted_quantity",
            "price_per_unit",
            "total_amount",
            "status",
            "payment_date",
            "remarks",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class FarmerPaymentCreateSerializer(serializers.Serializer):
    """Quantity, total, farmer and status are always set by the server."""

    delivery = serializers.SlugRelatedField(
        slug_field="delivery_reference",
        queryset=Delivery.objects.all(),
        help_text="Delivery reference, for example DEL-2026-00001.",
    )
    price_per_unit = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal("0.01"),
        help_text="Price per kilogram in Naira.",
    )
    remarks = serializers.CharField(required=False, allow_blank=True, default="")


class PaymentTotalsSerializer(serializers.Serializer):
    pending_count = serializers.IntegerField()
    pending_amount = serializers.DecimalField(max_digits=18, decimal_places=2)
    paid_count = serializers.IntegerField()
    paid_amount = serializers.DecimalField(max_digits=18, decimal_places=2)


class FarmerTotalsSerializer(serializers.Serializer):
    """One farmer's delivery and payment totals (GET /farmers/{id}/summary/).

    Lives here, next to PaymentTotalsSerializer, because this module already
    depends on the farmers app; the reverse import would be circular.
    """

    farmer = FarmerSummarySerializer()
    delivery_count = serializers.IntegerField()
    quantity_supplied = serializers.DecimalField(max_digits=18, decimal_places=2)
    quantity_accepted = serializers.DecimalField(max_digits=18, decimal_places=2)
    payments = PaymentTotalsSerializer()
