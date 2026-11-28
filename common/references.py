from django.utils import timezone


def next_reference(model, field: str, prefix: str) -> str:
    """Return the next yearly reference, for example FARM-2026-00001.

    Call this inside the transaction that creates the record. The field's
    unique constraint is the final guard against duplicates.
    """
    year_prefix = f"{prefix}-{timezone.now().year}-"
    latest = (
        model.objects.filter(**{f"{field}__startswith": year_prefix})
        .order_by(f"-{field}")
        .values_list(field, flat=True)
        .first()
    )
    number = int(latest.rsplit("-", 1)[1]) + 1 if latest else 1
    return f"{year_prefix}{number:05d}"
