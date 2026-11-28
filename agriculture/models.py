from django.db import models
from django.db.models.functions import Lower


class Unit(models.TextChoices):
    """Units of measurement. The MVP records everything in kilograms."""

    KG = "KG", "Kilogram"


class Crop(models.Model):
    name = models.CharField(max_length=100)
    category = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    default_unit = models.CharField(max_length=10, choices=Unit.choices, default=Unit.KG)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(Lower("name"), name="unique_crop_name_ci"),
        ]

    def __str__(self):
        return self.name
