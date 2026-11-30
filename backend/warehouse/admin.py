from django.contrib import admin

from .models import Warehouse, WarehouseIntake


@admin.register(Warehouse)
class WarehouseAdmin(admin.ModelAdmin):
    list_display = ["name", "location", "is_active"]
    list_filter = ["is_active"]
    search_fields = ["name", "location"]
    readonly_fields = ["created_at", "updated_at"]


@admin.register(WarehouseIntake)
class WarehouseIntakeAdmin(admin.ModelAdmin):
    list_display = ["delivery", "warehouse", "quantity_stored", "stored_by", "storage_date"]
    list_filter = ["warehouse"]
    search_fields = ["delivery__delivery_reference"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
