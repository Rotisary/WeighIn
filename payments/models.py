from django.conf import settings
from django.db import models
from django.db.models import Q


class FarmerPayment(models.Model):
    """What the organisation owes a farmer for one accepted delivery.

    WeighIn only records payments; no money is transferred through it.
    """

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        PAID = "PAID", "Paid"

    payment_reference = models.CharField(max_length=20, unique=True, editable=False)
    delivery = models.OneToOneField(
        "deliveries.Delivery", on_delete=models.PROTECT, related_name="payment"
    )
    farmer = models.ForeignKey(
        "farmers.Farmer", on_delete=models.PROTECT, related_name="payments"
    )
    accepted_quantity = models.DecimalField(max_digits=12, decimal_places=2)
    price_per_unit = models.DecimalField(max_digits=12, decimal_places=2)
    total_amount = models.DecimalField(max_digits=16, decimal_places=2)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    payment_date = models.DateField(null=True, blank=True)
    remarks = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(price_per_unit__gt=0), name="payment_price_positive"),
            models.CheckConstraint(
                condition=Q(accepted_quantity__gt=0), name="payment_quantity_positive"
            ),
            models.CheckConstraint(
                condition=Q(status="PENDING", payment_date__isnull=True)
                | Q(status="PAID", payment_date__isnull=False),
                name="payment_date_matches_status",
            ),
        ]

    def __str__(self):
        return self.payment_reference
