from django.conf import settings
from django.db import models
from django.db.models import F, Q

from agriculture.models import Unit


class Delivery(models.Model):
    class Status(models.TextChoices):
        REGISTERED = "REGISTERED", "Registered"
        WEIGHED = "WEIGHED", "Weighed"
        AWAITING_INSPECTION = "AWAITING_INSPECTION", "Awaiting inspection"
        ACCEPTED = "ACCEPTED", "Accepted"
        REJECTED = "REJECTED", "Rejected"
        STORED = "STORED", "Stored"
        RETURNED = "RETURNED", "Returned"

    delivery_reference = models.CharField(max_length=20, unique=True, editable=False)
    farmer = models.ForeignKey(
        "farmers.Farmer", on_delete=models.PROTECT, related_name="deliveries"
    )
    crop = models.ForeignKey(
        "agriculture.Crop", on_delete=models.PROTECT, related_name="deliveries"
    )
    delivery_date = models.DateField(db_index=True)
    estimated_quantity = models.DecimalField(max_digits=12, decimal_places=2)
    unit = models.CharField(max_length=10, choices=Unit.choices, default=Unit.KG)
    delivery_location = models.CharField(max_length=255)
    # Changed only through deliveries.services.change_status.
    status = models.CharField(
        max_length=32, choices=Status.choices, default=Status.REGISTERED, db_index=True
    )
    remarks = models.TextField(blank=True)
    received_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="received_deliveries"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "deliveries"
        constraints = [
            models.CheckConstraint(
                condition=Q(estimated_quantity__gt=0),
                name="delivery_estimated_quantity_positive",
            ),
        ]

    def __str__(self):
        return self.delivery_reference


class DeliveryStatusHistory(models.Model):
    delivery = models.ForeignKey(
        Delivery, on_delete=models.PROTECT, related_name="status_history"
    )
    from_status = models.CharField(
        max_length=32, choices=Delivery.Status.choices, null=True, blank=True
    )
    to_status = models.CharField(max_length=32, choices=Delivery.Status.choices)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    changed_at = models.DateTimeField(auto_now_add=True)
    note = models.TextField(blank=True)

    class Meta:
        ordering = ["changed_at", "id"]
        verbose_name_plural = "delivery status history"

    def __str__(self):
        return f"{self.delivery} {self.from_status} -> {self.to_status}"


class WeighingRecord(models.Model):
    delivery = models.OneToOneField(Delivery, on_delete=models.PROTECT, related_name="weighing")
    gross_weight = models.DecimalField(max_digits=12, decimal_places=2)
    tare_weight = models.DecimalField(max_digits=12, decimal_places=2)
    # Always gross_weight - tare_weight, calculated in deliveries.services.record_weighing.
    net_weight = models.DecimalField(max_digits=12, decimal_places=2)
    unit = models.CharField(max_length=10, choices=Unit.choices, default=Unit.KG)
    weighed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    weighing_date = models.DateField()
    remarks = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(gross_weight__gt=0), name="weighing_gross_positive"),
            models.CheckConstraint(condition=Q(tare_weight__gte=0), name="weighing_tare_not_negative"),
            models.CheckConstraint(
                condition=Q(tare_weight__lt=F("gross_weight")), name="weighing_tare_below_gross"
            ),
        ]

    def __str__(self):
        return f"Weighing for {self.delivery}"
