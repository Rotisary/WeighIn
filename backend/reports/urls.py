from django.urls import path

from .views import (
    DashboardActivityView,
    DashboardOverviewView,
    DeliveryReportExportView,
    DeliveryReportView,
    InventoryReportView,
    PaymentReportView,
)

urlpatterns = [
    path("dashboard/overview/", DashboardOverviewView.as_view(), name="dashboard-overview"),
    path("dashboard/activity/", DashboardActivityView.as_view(), name="dashboard-activity"),
    path("reports/deliveries/", DeliveryReportView.as_view(), name="report-deliveries"),
    path(
        "reports/deliveries/export/",
        DeliveryReportExportView.as_view(),
        name="report-deliveries-export",
    ),
    path("reports/payments/", PaymentReportView.as_view(), name="report-payments"),
    path("reports/inventory/", InventoryReportView.as_view(), name="report-inventory"),
]
