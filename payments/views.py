from drf_spectacular.utils import OpenApiExample, extend_schema, extend_schema_view
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsAdmin

from . import services
from .filters import FarmerPaymentFilter
from .models import FarmerPayment
from .serializers import (
    FarmerPaymentCreateSerializer,
    FarmerPaymentSerializer,
    PaymentTotalsSerializer,
)


@extend_schema_view(
    list=extend_schema(summary="List farmer payments (?status=PENDING for outstanding)"),
    retrieve=extend_schema(summary="Get a payment by its reference"),
)
class FarmerPaymentViewSet(viewsets.ReadOnlyModelViewSet):
    """Payment records for accepted deliveries. WeighIn records payments; it moves no money."""

    queryset = FarmerPayment.objects.select_related("delivery", "farmer", "created_by")
    serializer_class = FarmerPaymentSerializer
    permission_classes = [IsAdmin]
    lookup_field = "payment_reference"
    filterset_class = FarmerPaymentFilter
    search_fields = ["payment_reference", "delivery__delivery_reference"]
    ordering_fields = ["created_at", "total_amount", "payment_date"]

    @extend_schema(
        request=FarmerPaymentCreateSerializer,
        responses={201: FarmerPaymentSerializer},
        summary="Create a payment record for an accepted or stored delivery",
        examples=[
            OpenApiExample(
                "500 Naira per kg",
                request_only=True,
                value={"delivery": "DEL-2026-00001", "price_per_unit": "500"},
            )
        ],
    )
    def create(self, request):
        serializer = FarmerPaymentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = services.create_payment(user=request.user, **serializer.validated_data)
        return Response(FarmerPaymentSerializer(payment).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        request=None,
        responses=FarmerPaymentSerializer,
        summary="Record that the farmer was paid outside WeighIn (no money is transferred)",
    )
    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, payment_reference=None):
        payment = services.mark_payment_paid(payment=self.get_object())
        return Response(FarmerPaymentSerializer(payment).data)

    @extend_schema(
        responses=PaymentTotalsSerializer,
        summary="Outstanding (pending) and completed (paid) payment totals",
    )
    @action(detail=False, methods=["get"], pagination_class=None)
    def summary(self, request):
        totals = services.payment_totals(self.filter_queryset(self.get_queryset()))
        return Response(PaymentTotalsSerializer(totals).data)
