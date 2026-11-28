from rest_framework import serializers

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
    by_status = StatusCountSerializer(many=True)
    top_farmers = TopFarmerSerializer(many=True)
    inventory = CropInventorySerializer(many=True)
