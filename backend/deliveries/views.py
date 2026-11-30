from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiExample, extend_schema, extend_schema_view
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from accounts.permissions import IsAdmin, IsQualityInspector, IsReceivingOfficer

from . import services
from .filters import DeliveryFilter
from .models import Delivery, QualityAssessment, WeighingRecord
from .serializers import (
    DeliveryCreateSerializer,
    DeliveryReturnSerializer,
    DeliverySerializer,
    DeliveryStatusHistorySerializer,
    QualityAssessmentCreateSerializer,
    QualityAssessmentSerializer,
    WeighingCreateSerializer,
    WeighingRecordSerializer,
)

Status = Delivery.Status


@extend_schema_view(
    list=extend_schema(summary="List deliveries"),
    retrieve=extend_schema(summary="Get a delivery by its reference"),
    create=extend_schema(
        summary="Register a delivery",
        request=DeliveryCreateSerializer,
        responses={201: DeliverySerializer},
        examples=[
            OpenApiExample(
                "Maize delivery",
                request_only=True,
                value={
                    "farmer": 1,
                    "crop": 1,
                    "estimated_quantity": "4500",
                    "delivery_location": "Zaria collection centre",
                },
            )
        ],
    ),
)
class DeliveryViewSet(viewsets.ModelViewSet):
    """Produce deliveries, addressed by their reference (for example DEL-2026-00001)."""

    http_method_names = ["get", "post"]
    lookup_field = "delivery_reference"
    filterset_class = DeliveryFilter
    search_fields = ["delivery_reference"]
    ordering_fields = ["created_at", "delivery_date", "delivery_reference"]

    def get_permissions(self):
        if self.action == "create":
            return [IsReceivingOfficer()]
        if self.action == "weighing" and self.request.method == "POST":
            return [IsReceivingOfficer()]
        if self.action == "quality_assessment" and self.request.method == "POST":
            return [IsQualityInspector()]
        if self.action == "return_delivery":
            return [(IsAdmin | IsReceivingOfficer)()]
        return [(IsAdmin | IsReceivingOfficer | IsQualityInspector)()]

    def get_queryset(self):
        return Delivery.objects.visible_to(self.request.user)

    def get_serializer_class(self):
        if self.action == "create":
            return DeliveryCreateSerializer
        return DeliverySerializer

    def perform_create(self, serializer):
        serializer.instance = services.register_delivery(
            user=self.request.user, **serializer.validated_data
        )

    @extend_schema(
        responses=DeliveryStatusHistorySerializer(many=True),
        summary="Get a delivery's status history",
    )
    @action(detail=True, methods=["get"], pagination_class=None)
    def timeline(self, request, delivery_reference=None):
        delivery = self.get_object()
        history = delivery.status_history.select_related("changed_by")
        return Response(DeliveryStatusHistorySerializer(history, many=True).data)

    @extend_schema(
        methods=["GET"],
        responses=WeighingRecordSerializer,
        summary="Get a delivery's weighing record",
    )
    @extend_schema(
        methods=["POST"],
        request=WeighingCreateSerializer,
        responses={201: WeighingRecordSerializer},
        summary="Record the weighing of a registered delivery",
        examples=[
            OpenApiExample(
                "Loaded truck",
                request_only=True,
                value={"gross_weight": "6000", "tare_weight": "1500"},
            )
        ],
    )
    @action(detail=True, methods=["get", "post"])
    def weighing(self, request, delivery_reference=None):
        delivery = self.get_object()

        if request.method == "GET":
            try:
                weighing = delivery.weighing
            except WeighingRecord.DoesNotExist:
                raise NotFound("This delivery has not been weighed yet.")
            return Response(WeighingRecordSerializer(weighing).data)

        serializer = WeighingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        weighing = services.record_weighing(
            delivery=delivery, user=request.user, **serializer.validated_data
        )
        return Response(WeighingRecordSerializer(weighing).data, status=status.HTTP_201_CREATED)

    @extend_schema(
        methods=["GET"],
        responses=QualityAssessmentSerializer,
        summary="Get a delivery's quality assessment",
    )
    @extend_schema(
        methods=["POST"],
        request=QualityAssessmentCreateSerializer,
        responses={201: QualityAssessmentSerializer},
        summary="Record the quality assessment of a weighed delivery",
        examples=[
            OpenApiExample(
                "Grade A maize",
                request_only=True,
                value={
                    "moisture_content": "12",
                    "foreign_matter_percentage": "2",
                    "damaged_produce_percentage": "1",
                    "quality_grade": "GRADE_A",
                    "assessment_result": "PASSED",
                    "remarks": "Clean, dry maize",
                },
            )
        ],
    )
    @action(detail=True, methods=["get", "post"], url_path="quality-assessment")
    def quality_assessment(self, request, delivery_reference=None):
        if request.method == "GET":
            delivery = self.get_object()
            try:
                assessment = delivery.quality_assessment
            except QualityAssessment.DoesNotExist:
                raise NotFound("This delivery has not been assessed yet.")
            return Response(QualityAssessmentSerializer(assessment).data)

        # Inspectors may act on any delivery; the service explains why one is
        # not ready (for example, not weighed yet) instead of hiding it.
        delivery = get_object_or_404(Delivery, delivery_reference=delivery_reference)
        serializer = QualityAssessmentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assessment = services.submit_quality_assessment(
            delivery=delivery, user=request.user, **serializer.validated_data
        )
        return Response(
            QualityAssessmentSerializer(assessment).data, status=status.HTTP_201_CREATED
        )

    @extend_schema(
        request=DeliveryReturnSerializer,
        responses=DeliverySerializer,
        summary="Mark a rejected delivery as returned to the farmer",
    )
    @action(detail=True, methods=["post"], url_path="return")
    def return_delivery(self, request, delivery_reference=None):
        serializer = DeliveryReturnSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        delivery = services.return_delivery(
            delivery=self.get_object(), user=request.user, **serializer.validated_data
        )
        return Response(DeliverySerializer(delivery).data)


@extend_schema(summary="List deliveries awaiting quality inspection (oldest first)")
class PendingInspectionView(generics.ListAPIView):
    serializer_class = DeliverySerializer
    permission_classes = [IsAdmin | IsQualityInspector]
    filterset_class = None
    search_fields = []
    ordering_fields = []

    def get_queryset(self):
        return (
            Delivery.objects.select_related("farmer", "crop", "received_by", "weighing")
            .filter(status=Status.AWAITING_INSPECTION)
            .order_by("created_at", "id")
        )
