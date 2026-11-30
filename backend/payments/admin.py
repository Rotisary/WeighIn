from django.contrib import admin

from .models import FarmerPayment


@admin.register(FarmerPayment)
class FarmerPaymentAdmin(admin.ModelAdmin):
    """Payment records change only through the API, so the admin is read-only."""

    list_display = ["payment_reference", "delivery", "farmer", "total_amount", "status", "payment_date"]
    list_filter = ["status"]
    search_fields = ["payment_reference", "delivery__delivery_reference", "farmer__farmer_code"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
