from django.contrib import admin

from .models import Farmer


@admin.register(Farmer)
class FarmerAdmin(admin.ModelAdmin):
    list_display = ["farmer_code", "first_name", "last_name", "phone_number", "state", "lga", "is_active"]
    list_filter = ["is_active", "state", "gender"]
    search_fields = ["farmer_code", "first_name", "last_name", "phone_number"]
    readonly_fields = ["farmer_code", "created_at", "updated_at"]
