from django.core.exceptions import ValidationError

INVALID_PHONE_MESSAGE = "Enter a valid Nigerian mobile number, for example 08031234567."


def normalize_phone_number(value: str) -> str:
    """Return a Nigerian mobile number in the stored form +234XXXXXXXXXX.

    Accepts 0XXXXXXXXXX, 234XXXXXXXXXX and +234XXXXXXXXXX, ignoring spaces and
    hyphens. The 10-digit national number must start with 7, 8 or 9.
    """
    digits = (value or "").replace(" ", "").replace("-", "")

    if digits.startswith("+234"):
        national = digits[4:]
    elif digits.startswith("234"):
        national = digits[3:]
    elif digits.startswith("0"):
        national = digits[1:]
    else:
        raise ValidationError(INVALID_PHONE_MESSAGE)

    if len(national) != 10 or not national.isdigit() or national[0] not in "789":
        raise ValidationError(INVALID_PHONE_MESSAGE)

    return f"+234{national}"
