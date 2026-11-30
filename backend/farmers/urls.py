from rest_framework.routers import SimpleRouter

from .views import FarmerViewSet

router = SimpleRouter()
router.register("farmers", FarmerViewSet, basename="farmer")

urlpatterns = router.urls
