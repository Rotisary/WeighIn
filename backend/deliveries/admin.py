from django.contrib import admin

from .models import Delivery, DeliveryStatusHistory, QualityAssessment, WeighingRecord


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


class ReadOnlyAdmin(admin.ModelAdmin):
    """Workflow records are created through the API only and never edited."""

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(WeighingRecord)
class WeighingRecordAdmin(ReadOnlyAdmin):
    list_display = ["delivery", "gross_weight", "tare_weight", "net_weight", "weighed_by", "weighing_date"]
    search_fields = ["delivery__delivery_reference"]


@admin.register(QualityAssessment)
class QualityAssessmentAdmin(ReadOnlyAdmin):
    list_display = ["delivery", "quality_grade", "assessment_result", "inspected_by", "inspection_date"]
    list_filter = ["assessment_result", "quality_grade"]
    search_fields = ["delivery__delivery_reference"]
