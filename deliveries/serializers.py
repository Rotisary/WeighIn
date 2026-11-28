from decimal import Decimal

from rest_framework import serializers

from accounts.serializers import UserSummarySerializer
from agriculture.models import Unit
from agriculture.serializers import CropSummarySerializer
from farmers.serializers import FarmerSummarySerializer

from .models import Delivery, DeliveryStatusHistory


class DeliverySerializer(serializers.ModelSerializer):
    farmer = FarmerSummarySerializer(read_only=True)
    crop = CropSummarySerializer(read_only=True)
    received_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = Delivery
        fields = [
            "id",
            "delivery_reference",
            "farmer",
            "crop",
            "delivery_date",
            "estimated_quantity",
            "unit",
            "delivery_location",
            "status",
            "remarks",
            "received_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class DeliveryCreateSerializer(serializers.ModelSerializer):
    """Input for registering a delivery. Reference, status and officer are set by the server."""

    estimated_quantity = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0.01")
    )
    delivery_date = serializers.DateField(required=False)
    unit = serializers.ChoiceField(choices=Unit.choices, default=Unit.KG)

    class Meta:
        model = Delivery
        fields = [
            "farmer",
            "crop",
            "delivery_date",
            "estimated_quantity",
            "unit",
            "delivery_location",
            "remarks",
        ]

    def validate_farmer(self, farmer):
        if not farmer.is_active:
            raise serializers.ValidationError("This farmer is inactive.")
        return farmer

    def validate_crop(self, crop):
        if not crop.is_active:
            raise serializers.ValidationError("This crop is inactive.")
        return crop

    def to_representation(self, instance):
        return DeliverySerializer(instance).data


class DeliveryStatusHistorySerializer(serializers.ModelSerializer):
    changed_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = DeliveryStatusHistory
        fields = ["from_status", "to_status", "changed_by", "changed_at", "note"]
        read_only_fields = fields
