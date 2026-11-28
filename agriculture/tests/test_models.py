import pytest
from django.db import IntegrityError

from agriculture.models import Crop, Unit

pytestmark = pytest.mark.django_db


def test_crop_names_are_unique_ignoring_case():
    Crop.objects.create(name="Maize", category="Cereal")

    with pytest.raises(IntegrityError):
        Crop.objects.create(name="maize", category="Cereal")


def test_default_unit_is_kilogram():
    crop = Crop.objects.create(name="Rice", category="Cereal")

    assert crop.default_unit == Unit.KG
