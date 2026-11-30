from decimal import Decimal

from rest_framework import serializers

from accounts.serializers import UserSummarySerializer
from agriculture.models import Unit
from agriculture.serializers import CropSummarySerializer
from farmers.serializers import FarmerSummarySerializer

from .models import Delivery, DeliveryStatusHistory, QualityAssessment, WeighingRecord


class DeliverySerializer(serializers.ModelSerializer):
    farmer = FarmerSummarySerializer(read_only=True)
    crop = CropSummarySerializer(read_only=True)
    received_by = UserSummarySerializer(read_only=True)
    # Null until the delivery is weighed; the frontend's deliveries table shows it.
    net_weight = serializers.DecimalField(
        source="weighing.net_weight",
        max_digits=12,
        decimal_places=2,
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = Delivery
        fields = [
            "id",
            "delivery_reference",
            "farmer",
            "crop",
            "delivery_date",
            "estimated_quantity",
            "net_weight",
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


class WeighingRecordSerializer(serializers.ModelSerializer):
    delivery_reference = serializers.CharField(source="delivery.delivery_reference", read_only=True)
    delivery_status = serializers.CharField(source="delivery.status", read_only=True)
    weighed_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = WeighingRecord
        fields = [
            "delivery_reference",
            "delivery_status",
            "gross_weight",
            "tare_weight",
            "net_weight",
            "unit",
            "weighed_by",
            "weighing_date",
            "remarks",
            "created_at",
        ]
        read_only_fields = fields


class WeighingCreateSerializer(serializers.Serializer):
    gross_weight = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0.01")
    )
    tare_weight = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"))
    net_weight = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        required=False,
        help_text="Optional. If sent, it must equal gross_weight - tare_weight.",
    )
    unit = serializers.ChoiceField(choices=Unit.choices, default=Unit.KG)
    weighing_date = serializers.DateField(required=False)
    remarks = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        gross, tare = attrs["gross_weight"], attrs["tare_weight"]
        if tare >= gross:
            raise serializers.ValidationError(
                {"tare_weight": "Tare weight must be less than gross weight."}
            )
        submitted_net = attrs.pop("net_weight", None)
        if submitted_net is not None and submitted_net != gross - tare:
            raise serializers.ValidationError(
                {"net_weight": "Net weight must equal gross weight minus tare weight."}
            )
        return attrs


class QualityAssessmentSerializer(serializers.ModelSerializer):
    delivery_reference = serializers.CharField(source="delivery.delivery_reference", read_only=True)
    delivery_status = serializers.CharField(source="delivery.status", read_only=True)
    inspected_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = QualityAssessment
        fields = [
            "delivery_reference",
            "delivery_status",
            "moisture_content",
            "foreign_matter_percentage",
            "damaged_produce_percentage",
            "quality_grade",
            "assessment_result",
            "remarks",
            "inspected_by",
            "inspection_date",
            "created_at",
        ]
        read_only_fields = fields


def percentage_field():
    return serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal("0"), max_value=Decimal("100")
    )


class QualityAssessmentCreateSerializer(serializers.Serializer):
    moisture_content = percentage_field()
    foreign_matter_percentage = percentage_field()
    damaged_produce_percentage = percentage_field()
    quality_grade = serializers.ChoiceField(choices=QualityAssessment.Grade.choices)
    assessment_result = serializers.ChoiceField(choices=QualityAssessment.Result.choices)
    remarks = serializers.CharField(required=False, allow_blank=True, default="")
    inspection_date = serializers.DateField(required=False)

    def validate(self, attrs):
        if (
            attrs["quality_grade"] == QualityAssessment.Grade.REJECTED
            and attrs["assessment_result"] == QualityAssessment.Result.PASSED
        ):
            raise serializers.ValidationError(
                {"assessment_result": "A REJECTED grade must have a FAILED result."}
            )
        return attrs


class DeliveryReturnSerializer(serializers.Serializer):
    remarks = serializers.CharField(required=False, allow_blank=True, default="")
