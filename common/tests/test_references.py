import pytest
from django.utils import timezone

from common.references import next_reference
from farmers.models import Farmer

pytestmark = pytest.mark.django_db

YEAR = timezone.now().year


def make_farmer(code, phone):
    return Farmer.objects.create(
        farmer_code=code,
        first_name="Test",
        last_name="Farmer",
        phone_number=phone,
        gender=Farmer.Gender.FEMALE,
        state="Kaduna",
        lga="Zaria",
        address="Samaru",
    )


def test_first_reference_of_the_year():
    assert next_reference(Farmer, "farmer_code", "FARM") == f"FARM-{YEAR}-00001"


def test_reference_increments_from_the_highest_number():
    make_farmer(f"FARM-{YEAR}-00001", "+2348030000001")
    make_farmer(f"FARM-{YEAR}-00009", "+2348030000009")

    assert next_reference(Farmer, "farmer_code", "FARM") == f"FARM-{YEAR}-00010"


def test_previous_year_does_not_affect_this_year():
    make_farmer(f"FARM-{YEAR - 1}-00042", "+2348030000042")

    assert next_reference(Farmer, "farmer_code", "FARM") == f"FARM-{YEAR}-00001"
