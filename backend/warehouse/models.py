from django.conf import settings
from django.db import models
from django.db.models import Q

from agriculture.models import Unit


class Warehouse(models.Model):
    name = models.CharField(max_length=150)
    location = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class WarehouseIntake(models.Model):
    delivery = models.OneToOneField(
        "deliveries.Delivery", on_delete=models.PROTECT, related_name="warehouse_intake"
    )
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, related_name="intakes")
    quantity_stored = models.DecimalField(max_digits=12, decimal_places=2)
    unit = models.CharField(max_length=10, choices=Unit.choices, default=Unit.KG)
    stored_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    storage_date = models.DateField()
    remarks = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(quantity_stored__gt=0), name="intake_quantity_positive"
            ),
        ]

    def __str__(self):
        return f"{self.delivery} -> {self.warehouse}"
