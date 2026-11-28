from django.contrib import admin

from .models import Delivery, DeliveryStatusHistory


class DeliveryStatusHistoryInline(admin.TabularInline):
    model = DeliveryStatusHistory
    extra = 0
    can_delete = False
    readonly_fields = ["from_status", "to_status", "changed_by", "changed_at", "note"]

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Delivery)
class DeliveryAdmin(admin.ModelAdmin):
    list_display = ["delivery_reference", "farmer", "crop", "delivery_date", "status", "received_by"]
    list_filter = ["status", "crop", "delivery_date"]
    search_fields = ["delivery_reference", "farmer__farmer_code", "farmer__last_name"]
    readonly_fields = ["delivery_reference", "status", "created_at", "updated_at"]
    inlines = [DeliveryStatusHistoryInline]
