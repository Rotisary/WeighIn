from django.contrib import admin

from .models import Crop


@admin.register(Crop)
class CropAdmin(admin.ModelAdmin):
    list_display = ["name", "category", "default_unit", "is_active"]
    list_filter = ["is_active", "category"]
    search_fields = ["name"]
    readonly_fields = ["created_at", "updated_at"]
