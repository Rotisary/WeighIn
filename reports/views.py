from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdmin

from . import statistics
from .serializers import DashboardSerializer, PeriodQuerySerializer


class DashboardOverviewView(APIView):
    permission_classes = [IsAdmin]

    @extend_schema(
        parameters=[PeriodQuerySerializer],
        responses=DashboardSerializer,
        summary="Operational dashboard (delivery statistics can be limited to a date range)",
    )
    def get(self, request):
        query = PeriodQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        date_from = query.validated_data.get("date_from")
        date_to = query.validated_data.get("date_to")

        deliveries = statistics.deliveries_in_period(date_from, date_to)
        data = {
            "period": {"date_from": date_from, "date_to": date_to},
            "totals": statistics.overview_totals(deliveries),
            "by_crop": statistics.stats_by_crop(deliveries),
            "by_status": statistics.stats_by_status(deliveries),
            "top_farmers": statistics.top_farmers(deliveries),
            "inventory": statistics.inventory_by_crop(),
        }
        return Response(DashboardSerializer(data).data)
