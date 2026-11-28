from .models import Crop


def register_crop(**data) -> Crop:
    return Crop.objects.create(**data)


def deactivate_crop(crop: Crop) -> Crop:
    if crop.is_active:
        crop.is_active = False
        crop.save(update_fields=["is_active", "updated_at"])
    return crop
