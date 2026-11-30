from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import WarehouseIntakeView, WarehouseViewSet

router = SimpleRouter()
router.register("warehouses", WarehouseViewSet, basename="warehouse")

urlpatterns = [
    path(
        "deliveries/<str:delivery_reference>/warehouse-intake/",
        WarehouseIntakeView.as_view(),
        name="delivery-warehouse-intake",
    ),
] + router.urls
