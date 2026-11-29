from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import (
    OpenApiExample,
    OpenApiParameter,
    extend_schema,
    extend_schema_view,
)
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from accounts.permissions import IsAdmin, IsQualityInspector, IsReceivingOfficer
from deliveries.models import Delivery

from . import services
from .inventory import inventory_lines
from .models import Warehouse, WarehouseIntake
from .serializers import (
    InventoryQuerySerializer,
    WarehouseIntakeCreateSerializer,
    WarehouseIntakeSerializer,
    WarehouseInventorySerializer,
    WarehouseSerializer,
)


@extend_schema_view(
    list=extend_schema(summary="List warehouses"),
    retrieve=extend_schema(summary="Get a warehouse"),
    create=extend_schema(summary="Register a warehouse"),
    partial_update=extend_schema(summary="Update a warehouse"),
)
class WarehouseViewSet(viewsets.ModelViewSet):
    """Warehouses are managed by admins; receiving officers can look up active ones."""

    serializer_class = WarehouseSerializer
    http_method_names = ["get", "post", "patch"]
    filterset_fields = ["is_active"]
    search_fields = ["name", "location"]
    ordering_fields = ["name", "created_at"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [(IsAdmin | IsReceivingOfficer)()]
        return [IsAdmin()]

    def get_queryset(self):
        warehouses = Warehouse.objects.all()
        if getattr(self.request.user, "role", None) != User.Role.ADMIN:
            warehouses = warehouses.filter(is_active=True)
        return warehouses

    @extend_schema(request=None, responses=WarehouseSerializer, summary="Deactivate a warehouse")
    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        warehouse = services.deactivate_warehouse(self.get_object())
        return Response(WarehouseSerializer(warehouse).data)

    @extend_schema(
        responses=WarehouseIntakeSerializer(many=True),
        summary="List the deliveries stored in a warehouse (intake history)",
    )
    @action(detail=True, methods=["get"], filterset_fields=[], search_fields=[])
    def intakes(self, request, pk=None):
        warehouse = self.get_object()
        intakes = warehouse.intakes.select_related(
            "delivery__farmer", "delivery__crop", "warehouse", "stored_by"
        )
        page = self.paginate_queryset(intakes)
        return self.get_paginated_response(WarehouseIntakeSerializer(page, many=True).data)

    @extend_schema(
        parameters=[OpenApiParameter("crop", OpenApiTypes.INT, description="Only this crop")],
        responses=WarehouseInventorySerializer,
        summary="Get a warehouse's inventory, grouped by crop",
    )
    @action(detail=True, methods=["get"], filterset_fields=[], search_fields=[])
    def inventory(self, request, pk=None):
        warehouse = self.get_object()
        query = InventoryQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)

        lines = inventory_lines(warehouse=warehouse, crop=query.validated_data.get("crop"))
        data = {
            "warehouse": {"id": warehouse.pk, "name": warehouse.name},
            "items": [
                {"crop": line["crop"], "total_quantity": line["total_quantity"]} for line in lines
            ],
        }
        return Response(WarehouseInventorySerializer(data).data)


class WarehouseIntakeView(APIView):
    """Storage of an accepted delivery: `deliveries/{reference}/warehouse-intake/`."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [(IsAdmin | IsReceivingOfficer)()]
        return [(IsAdmin | IsReceivingOfficer | IsQualityInspector)()]

    def get_delivery(self, request, delivery_reference):
        return get_object_or_404(
            Delivery.objects.visible_to(request.user), delivery_reference=delivery_reference
        )

    @extend_schema(responses=WarehouseIntakeSerializer, summary="Get a delivery's warehouse intake")
    def get(self, request, delivery_reference):
        delivery = self.get_delivery(request, delivery_reference)
        try:
            intake = delivery.warehouse_intake
        except WarehouseIntake.DoesNotExist:
            raise NotFound("This delivery has not been stored yet.")
        return Response(WarehouseIntakeSerializer(intake).data)

    @extend_schema(
        request=WarehouseIntakeCreateSerializer,
        responses={201: WarehouseIntakeSerializer},
        summary="Store an accepted delivery in a warehouse",
        examples=[
            OpenApiExample(
                "Store the full delivery",
                request_only=True,
                value={"warehouse": 1, "quantity_stored": "4500"},
            )
        ],
    )
    def post(self, request, delivery_reference):
        delivery = self.get_delivery(request, delivery_reference)
        serializer = WarehouseIntakeCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        intake = services.record_warehouse_intake(
            delivery=delivery, user=request.user, **serializer.validated_data
        )
        return Response(WarehouseIntakeSerializer(intake).data, status=status.HTTP_201_CREATED)
