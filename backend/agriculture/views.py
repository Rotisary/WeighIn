from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsAdmin, IsReceivingOfficer

from . import services
from .filters import CropFilter
from .models import Crop
from .serializers import CropSerializer


@extend_schema_view(
    list=extend_schema(summary="List crops"),
    retrieve=extend_schema(summary="Get a crop"),
    create=extend_schema(summary="Register a crop"),
    partial_update=extend_schema(summary="Update a crop"),
)
class CropViewSet(viewsets.ModelViewSet):
    """Crops are managed by admins; receiving officers can look up active crops."""

    serializer_class = CropSerializer
    http_method_names = ["get", "post", "patch"]
    filterset_class = CropFilter
    search_fields = ["name"]
    ordering_fields = ["name", "created_at"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [(IsAdmin | IsReceivingOfficer)()]
        return [IsAdmin()]

    def get_queryset(self):
        crops = Crop.objects.all()
        if getattr(self.request.user, "role", None) != User.Role.ADMIN:
            crops = crops.filter(is_active=True)
        return crops

    def perform_create(self, serializer):
        serializer.instance = services.register_crop(**serializer.validated_data)

    @extend_schema(request=None, responses=CropSerializer, summary="Deactivate a crop")
    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        crop = services.deactivate_crop(self.get_object())
        return Response(CropSerializer(crop).data)
