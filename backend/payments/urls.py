from rest_framework.routers import SimpleRouter

from .views import FarmerPaymentViewSet

router = SimpleRouter()
router.register("payments", FarmerPaymentViewSet, basename="payment")

urlpatterns = router.urls
