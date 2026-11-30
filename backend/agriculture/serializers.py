from rest_framework import serializers

from .models import Crop


class CropSerializer(serializers.ModelSerializer):
    class Meta:
        model = Crop
        fields = [
            "id",
            "name",
            "category",
            "description",
            "default_unit",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["is_active", "created_at", "updated_at"]

    def validate_name(self, value):
        name = value.strip()
        others = Crop.objects.filter(name__iexact=name)
        if self.instance is not None:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError("A crop with this name already exists.")
        return name


class CropSummarySerializer(serializers.ModelSerializer):
    """Compact crop representation nested in other resources."""

    class Meta:
        model = Crop
        fields = ["id", "name", "default_unit"]
