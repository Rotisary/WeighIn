from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import Farmer
from .validators import normalize_phone_number


class FarmerSerializer(serializers.ModelSerializer):
    # Declared explicitly so uniqueness is checked after normalization.
    phone_number = serializers.CharField(max_length=20)

    class Meta:
        model = Farmer
        fields = [
            "id",
            "farmer_code",
            "first_name",
            "last_name",
            "full_name",
            "phone_number",
            "gender",
            "state",
            "lga",
            "address",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["farmer_code", "full_name", "is_active", "created_at", "updated_at"]

    def validate_phone_number(self, value):
        try:
            phone_number = normalize_phone_number(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages)

        others = Farmer.objects.filter(phone_number=phone_number)
        if self.instance is not None:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("A farmer with this phone number already exists.")
        return phone_number


class FarmerSummarySerializer(serializers.ModelSerializer):
    """Compact farmer representation nested in other resources."""

    class Meta:
        model = Farmer
        fields = ["id", "farmer_code", "full_name", "phone_number"]

