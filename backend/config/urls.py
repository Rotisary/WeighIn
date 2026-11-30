from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

# Each feature adds its app here.
api_v1_patterns = [
    path("", include("accounts.urls")),
    path("", include("farmers.urls")),
    path("", include("agriculture.urls")),
    path("", include("deliveries.urls")),
    path("", include("warehouse.urls")),
    path("", include("payments.urls")),
    path("", include("reports.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include(api_v1_patterns)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    path("api-auth/", include("rest_framework.urls")),
]
