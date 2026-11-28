import pytest
from django.core.exceptions import ValidationError

from farmers.validators import normalize_phone_number


@pytest.mark.parametrize(
    "value",
    ["08031234567", "2348031234567", "+2348031234567", "+234 803 123 4567", "0803-123-4567"],
)
def test_accepted_formats_are_normalized(value):
    assert normalize_phone_number(value) == "+2348031234567"


@pytest.mark.parametrize(
    "value",
    ["", "0803123456", "080312345678", "0803ABC4567", "+2341031234567", "8031234567"],
)
def test_invalid_numbers_are_rejected(value):
    with pytest.raises(ValidationError):
        normalize_phone_number(value)
