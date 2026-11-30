from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import DeliveryViewSet, PendingInspectionView

router = SimpleRouter()
router.register("deliveries", DeliveryViewSet, basename="delivery")

urlpatterns = [
    path(
        "quality-assessments/pending/",
        PendingInspectionView.as_view(),
        name="quality-assessments-pending",
    ),
] + router.urls
