from decimal import Decimal

from rest_framework import serializers

from accounts.serializers import UserSummarySerializer
from agriculture.models import Unit
from agriculture.serializers import CropSummarySerializer
from farmers.serializers import FarmerSummarySerializer

from .models import Warehouse, WarehouseIntake


class WarehouseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Warehouse
        fields = ["id", "name", "location", "description", "is_active", "created_at", "updated_at"]
        read_only_fields = ["is_active", "created_at", "updated_at"]


class WarehouseSummarySerializer(serializers.ModelSerializer):
    """Compact warehouse representation nested in other resources."""

    class Meta:
        model = Warehouse
        fields = ["id", "name"]


class WarehouseIntakeSerializer(serializers.ModelSerializer):
    delivery_reference = serializers.CharField(source="delivery.delivery_reference", read_only=True)
    delivery_status = serializers.CharField(source="delivery.status", read_only=True)
    farmer = FarmerSummarySerializer(source="delivery.farmer", read_only=True)
    crop = CropSummarySerializer(source="delivery.crop", read_only=True)
    warehouse = WarehouseSummarySerializer(read_only=True)
    stored_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = WarehouseIntake
        fields = [
            "delivery_reference",
            "delivery_status",
            "farmer",
            "crop",
            "warehouse",
            "quantity_stored",
            "unit",
            "stored_by",
            "storage_date",
            "remarks",
            "created_at",
        ]
        read_only_fields = fields


class WarehouseIntakeCreateSerializer(serializers.Serializer):
    warehouse = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all())
    quantity_stored = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0.01")
    )
    unit = serializers.ChoiceField(choices=Unit.choices, default=Unit.KG)
    storage_date = serializers.DateField(required=False)
    remarks = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_warehouse(self, warehouse):
        if not warehouse.is_active:
            raise serializers.ValidationError("This warehouse is inactive.")
        return warehouse


class InventoryCropSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    default_unit = serializers.CharField()


class InventoryWarehouseSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()


class InventoryLineSerializer(serializers.Serializer):
    warehouse = InventoryWarehouseSerializer()
    crop = InventoryCropSerializer()
    total_quantity = serializers.DecimalField(max_digits=14, decimal_places=2)


class WarehouseInventoryItemSerializer(serializers.Serializer):
    crop = InventoryCropSerializer()
    total_quantity = serializers.DecimalField(max_digits=14, decimal_places=2)


class WarehouseInventorySerializer(serializers.Serializer):
    warehouse = InventoryWarehouseSerializer()
    items = WarehouseInventoryItemSerializer(many=True)


class InventoryQuerySerializer(serializers.Serializer):
    crop = serializers.IntegerField(required=False)
    warehouse = serializers.IntegerField(required=False)
