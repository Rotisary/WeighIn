from django.db import models


class Farmer(models.Model):
    class Gender(models.TextChoices):
        MALE = "MALE", "Male"
        FEMALE = "FEMALE", "Female"

    farmer_code = models.CharField(max_length=20, unique=True, editable=False)
    first_name = models.CharField(max_length=100, db_index=True)
    last_name = models.CharField(max_length=100, db_index=True)
    phone_number = models.CharField(max_length=14, unique=True)
    gender = models.CharField(max_length=10, choices=Gender.choices)
    state = models.CharField(max_length=100, db_index=True)
    lga = models.CharField("LGA", max_length=100, db_index=True)
    address = models.CharField(max_length=255)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.farmer_code} {self.full_name}"

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"
