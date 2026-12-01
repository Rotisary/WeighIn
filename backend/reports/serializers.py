from django.core.exceptions import ObjectDoesNotExist
from rest_framework import serializers

from accounts.serializers import UserSummarySerializer
from deliveries.models import DeliveryStatusHistory
from payments.serializers import FarmerPaymentSerializer, PaymentTotalsSerializer

AMOUNT = {"max_digits": 18, "decimal_places": 2}


class PeriodQuerySerializer(serializers.Serializer):
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)

    def validate(self, attrs):
        date_from, date_to = attrs.get("date_from"), attrs.get("date_to")
        if date_from and date_to and date_from > date_to:
            raise serializers.ValidationError({"date_to": "date_to must not be before date_from."})
        return attrs


class PeriodSerializer(serializers.Serializer):
    date_from = serializers.DateField(allow_null=True)
    date_to = serializers.DateField(allow_null=True)


class CropRefSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()


class FarmerRefSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    farmer_code = serializers.CharField()
    full_name = serializers.CharField()


class OverviewTotalsSerializer(serializers.Serializer):
    total_farmers = serializers.IntegerField()
    total_deliveries = serializers.IntegerField()
    awaiting_inspection = serializers.IntegerField()
    accepted_deliveries = serializers.IntegerField()
    rejected_deliveries = serializers.IntegerField()
    stored_deliveries = serializers.IntegerField()
    quantity_received = serializers.DecimalField(**AMOUNT)
    quantity_accepted = serializers.DecimalField(**AMOUNT)
    quantity_stored = serializers.DecimalField(**AMOUNT)
    pending_payments = serializers.IntegerField()
    outstanding_payment_amount = serializers.DecimalField(**AMOUNT)
    completed_payments = serializers.IntegerField()
    completed_payment_amount = serializers.DecimalField(**AMOUNT)


class CropStatsSerializer(serializers.Serializer):
    crop = CropRefSerializer()
    delivery_count = serializers.IntegerField()
    quantity_received = serializers.DecimalField(**AMOUNT)
    quantity_accepted = serializers.DecimalField(**AMOUNT)


class DateStatsSerializer(serializers.Serializer):
    delivery_date = serializers.DateField()
    delivery_count = serializers.IntegerField()
    quantity_received = serializers.DecimalField(**AMOUNT)


class StatusCountSerializer(serializers.Serializer):
    status = serializers.CharField()
    count = serializers.IntegerField()


class TopFarmerSerializer(serializers.Serializer):
    farmer = FarmerRefSerializer()
    delivery_count = serializers.IntegerField()
    total_quantity = serializers.DecimalField(**AMOUNT)


class CropInventorySerializer(serializers.Serializer):
    crop = CropRefSerializer()
    total_quantity = serializers.DecimalField(**AMOUNT)


class DashboardSerializer(serializers.Serializer):
    period = PeriodSerializer()
    totals = OverviewTotalsSerializer()
    by_crop = CropStatsSerializer(many=True)
    by_date = DateStatsSerializer(many=True)
    by_status = StatusCountSerializer(many=True)
    top_farmers = TopFarmerSerializer(many=True)
    inventory = CropInventorySerializer(many=True)


class ActivitySerializer(serializers.ModelSerializer):
    """One delivery status change in the dashboard's recent-activity feed."""

    delivery_reference = serializers.CharField(source="delivery.delivery_reference", read_only=True)
    changed_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = DeliveryStatusHistory
        fields = ["delivery_reference", "from_status", "to_status", "changed_by", "changed_at"]
        read_only_fields = fields


class ReportFarmerSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    farmer_code = serializers.CharField()
    full_name = serializers.CharField()
    phone_number = serializers.CharField()


class DeliveryReportRowSerializer(serializers.Serializer):
    """One delivery with the outcome of every workflow step (null when not reached)."""

    delivery_reference = serializers.CharField()
    farmer = ReportFarmerSerializer()
    crop = CropRefSerializer()
    delivery_date = serializers.DateField()
    net_weight = serializers.SerializerMethodField()
    assessment_result = serializers.SerializerMethodField()
    status = serializers.CharField()
    warehouse = serializers.SerializerMethodField()
    payment_status = serializers.SerializerMethodField()

    def get_net_weight(self, delivery) -> str | None:
        weighing = related_or_none(delivery, "weighing")
        return f"{weighing.net_weight:.2f}" if weighing else None

    def get_assessment_result(self, delivery) -> str | None:
        assessment = related_or_none(delivery, "quality_assessment")
        return assessment.assessment_result if assessment else None

    def get_warehouse(self, delivery) -> dict | None:
        intake = related_or_none(delivery, "warehouse_intake")
        return {"id": intake.warehouse_id, "name": intake.warehouse.name} if intake else None

    def get_payment_status(self, delivery) -> str | None:
        payment = related_or_none(delivery, "payment")
        return payment.status if payment else None


def related_or_none(delivery, name):
    """The delivery's one-to-one record for a workflow step, or None if it has none yet."""
    try:
        return getattr(delivery, name)
    except ObjectDoesNotExist:
        return None


class PaymentReportSerializer(serializers.Serializer):
    """Documents the payments report: the paginated list plus totals for the filters."""

    count = serializers.IntegerField()
    next = serializers.URLField(allow_null=True)
    previous = serializers.URLField(allow_null=True)
    results = FarmerPaymentSerializer(many=True)
    summary = PaymentTotalsSerializer()
