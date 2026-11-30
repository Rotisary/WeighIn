from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsAdmin, IsReceivingOfficer
from deliveries.serializers import DeliverySerializer
from payments.serializers import FarmerPaymentSerializer, FarmerTotalsSerializer

from . import services
from .filters import FarmerFilter
from .models import Farmer
from .serializers import FarmerSerializer


@extend_schema_view(
    list=extend_schema(summary="List farmers"),
    retrieve=extend_schema(summary="Get a farmer"),
    create=extend_schema(summary="Register a farmer"),
    partial_update=extend_schema(summary="Update a farmer"),
)
class FarmerViewSet(viewsets.ModelViewSet):
    """Farmers are managed by admins; receiving officers can look up active farmers."""

    serializer_class = FarmerSerializer
    http_method_names = ["get", "post", "patch"]
    filterset_class = FarmerFilter
    search_fields = ["first_name", "last_name", "phone_number", "farmer_code"]
    ordering_fields = ["created_at", "last_name", "farmer_code"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [(IsAdmin | IsReceivingOfficer)()]
        return [IsAdmin()]

    def get_queryset(self):
        farmers = Farmer.objects.all()
        if getattr(self.request.user, "role", None) != User.Role.ADMIN:
            farmers = farmers.filter(is_active=True)
        return farmers

    def perform_create(self, serializer):
        serializer.instance = services.register_farmer(**serializer.validated_data)

    @extend_schema(request=None, responses=FarmerSerializer, summary="Deactivate a farmer")
    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        farmer = services.deactivate_farmer(self.get_object())
        return Response(FarmerSerializer(farmer).data)

    @extend_schema(
        responses=DeliverySerializer(many=True), summary="List a farmer's delivery history"
    )
    @action(detail=True, methods=["get"], filterset_class=None, search_fields=[])
    def deliveries(self, request, pk=None):
        farmer = self.get_object()
        deliveries = farmer.deliveries.select_related("farmer", "crop", "received_by", "weighing")
        page = self.paginate_queryset(deliveries)
        return self.get_paginated_response(DeliverySerializer(page, many=True).data)

    @extend_schema(
        responses=FarmerPaymentSerializer(many=True), summary="List a farmer's payment history"
    )
    @action(detail=True, methods=["get"], filterset_class=None, search_fields=[])
    def payments(self, request, pk=None):
        farmer = self.get_object()
        payments = farmer.payments.select_related("delivery", "farmer", "created_by")
        page = self.paginate_queryset(payments)
        return self.get_paginated_response(FarmerPaymentSerializer(page, many=True).data)

    @extend_schema(
        responses=FarmerTotalsSerializer,
        summary="Get a farmer's delivery and payment totals",
    )
    @action(detail=True, methods=["get"], filterset_class=None, search_fields=[])
    def summary(self, request, pk=None):
        farmer = self.get_object()
        return Response(FarmerTotalsSerializer(services.farmer_summary(farmer)).data)
