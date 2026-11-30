from rest_framework.routers import SimpleRouter

from .views import CropViewSet

router = SimpleRouter()
router.register("crops", CropViewSet, basename="crop")

urlpatterns = router.urls
