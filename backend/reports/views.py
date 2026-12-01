import csv

from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdmin
from deliveries.models import Delivery, DeliveryStatusHistory
from payments.filters import FarmerPaymentFilter
from payments.models import FarmerPayment
from payments.serializers import FarmerPaymentSerializer, PaymentTotalsSerializer
from payments.services import payment_totals
from warehouse.inventory import inventory_lines
from warehouse.serializers import InventoryLineSerializer, InventoryQuerySerializer

from . import statistics
from .filters import DeliveryReportFilter
from .serializers import (
    ActivitySerializer,
    DashboardSerializer,
    DeliveryReportRowSerializer,
    PaymentReportSerializer,
    PeriodQuerySerializer,
)


class DashboardOverviewView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(
        parameters=[PeriodQuerySerializer],
        responses=DashboardSerializer,
        summary="Operational dashboard (delivery statistics can be limited to a date range)",
    )
    def get(self, request):
        query = PeriodQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        date_from = query.validated_data.get("date_from")
        date_to = query.validated_data.get("date_to")

        deliveries = statistics.deliveries_in_period(date_from, date_to)
        data = {
            "period": {"date_from": date_from, "date_to": date_to},
            "totals": statistics.overview_totals(deliveries),
            "by_crop": statistics.stats_by_crop(deliveries),
            "by_date": statistics.deliveries_by_date(deliveries),
            "by_status": statistics.stats_by_status(deliveries),
            "top_farmers": statistics.top_farmers(deliveries),
            "inventory": statistics.inventory_by_crop(),
        }
        return Response(DashboardSerializer(data).data)


@extend_schema(summary="Recent activity: the latest delivery status changes, newest first")
class DashboardActivityView(generics.ListAPIView):
    permission_classes = [IsAdmin]
    serializer_class = ActivitySerializer
    filter_backends = []

    def get_queryset(self):
        return DeliveryStatusHistory.objects.select_related("delivery", "changed_by").order_by(
            "-changed_at", "-id"
        )


DELIVERY_REPORT_COLUMNS = [
    "delivery_reference",
    "farmer_code",
    "farmer_name",
    "farmer_phone",
    "crop",
    "delivery_date",
    "net_weight",
    "assessment_result",
    "status",
    "warehouse",
    "payment_status",
]


def spreadsheet_safe(value: str) -> str:
    """Stop spreadsheet programs from running user-entered text as a formula."""
    if value and value[0] in "=+-@":
        return f"'{value}"
    return value


@extend_schema(summary="Delivery report (filter by date range, farmer, crop and status)")
class DeliveryReportView(generics.ListAPIView):
    permission_classes = [IsAdmin]
    serializer_class = DeliveryReportRowSerializer
    filterset_class = DeliveryReportFilter
    search_fields = []
    ordering_fields = []

    def get_queryset(self):
        return Delivery.objects.select_related(
            "farmer",
            "crop",
            "weighing",
            "quality_assessment",
            "warehouse_intake__warehouse",
            "payment",
        ).order_by("delivery_date", "delivery_reference")


@extend_schema(
    summary="Export the delivery report as CSV (same filters, all rows)",
    responses={(200, "text/csv"): OpenApiTypes.STR},
)
class DeliveryReportExportView(DeliveryReportView):
    pagination_class = None

    def list(self, request, *args, **kwargs):
        deliveries = self.filter_queryset(self.get_queryset())
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = 'attachment; filename="delivery-report.csv"'

        writer = csv.writer(response)
        writer.writerow(DELIVERY_REPORT_COLUMNS)
        for row in DeliveryReportRowSerializer(deliveries, many=True).data:
            writer.writerow(
                [
                    row["delivery_reference"],
                    row["farmer"]["farmer_code"],
                    spreadsheet_safe(row["farmer"]["full_name"]),
                    row["farmer"]["phone_number"],
                    spreadsheet_safe(row["crop"]["name"]),
                    row["delivery_date"],
                    row["net_weight"] or "",
                    row["assessment_result"] or "",
                    row["status"],
                    spreadsheet_safe(row["warehouse"]["name"]) if row["warehouse"] else "",
                    row["payment_status"] or "",
                ]
            )
        return response


@extend_schema(
    summary="Payments report: payments matching the filters, with their totals",
    parameters=[
        OpenApiParameter("status", OpenApiTypes.STR, enum=FarmerPayment.Status.values),
        OpenApiParameter("farmer", OpenApiTypes.INT),
        OpenApiParameter("payment_date_after", OpenApiTypes.DATE),
        OpenApiParameter("payment_date_before", OpenApiTypes.DATE),
        OpenApiParameter("search", OpenApiTypes.STR, description="Payment or delivery reference"),
        OpenApiParameter("page", OpenApiTypes.INT),
        OpenApiParameter("page_size", OpenApiTypes.INT),
    ],
    responses=PaymentReportSerializer,
)
class PaymentReportView(generics.GenericAPIView):
    permission_classes = [IsAdmin]
    serializer_class = FarmerPaymentSerializer
    filterset_class = FarmerPaymentFilter
    search_fields = ["payment_reference", "delivery__delivery_reference"]
    ordering_fields = []

    def get_queryset(self):
        return FarmerPayment.objects.select_related("delivery", "farmer", "created_by")

    def get(self, request):
        payments = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(payments)
        response = self.get_paginated_response(self.get_serializer(page, many=True).data)
        response.data["summary"] = PaymentTotalsSerializer(payment_totals(payments)).data
        return response


class InventoryReportView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(
        parameters=[InventoryQuerySerializer],
        responses=InventoryLineSerializer(many=True),
        summary="Inventory report: stock per warehouse and crop",
    )
    def get(self, request):
        query = InventoryQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        lines = inventory_lines(
            warehouse=query.validated_data.get("warehouse"),
            crop=query.validated_data.get("crop"),
        )
        return Response(InventoryLineSerializer(lines, many=True).data)
