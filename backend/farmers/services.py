from django.db import transaction

from common.references import next_reference

from .models import Farmer


@transaction.atomic
def register_farmer(**data) -> Farmer:
    farmer_code = next_reference(Farmer, "farmer_code", "FARM")
    return Farmer.objects.create(farmer_code=farmer_code, **data)


def deactivate_farmer(farmer: Farmer) -> Farmer:
    if farmer.is_active:
        farmer.is_active = False
        farmer.save(update_fields=["is_active", "updated_at"])
    return farmer
