import django_filters

from deliveries.models import Delivery


class DeliveryReportFilter(django_filters.FilterSet):
    date_from = django_filters.DateFilter(field_name="delivery_date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="delivery_date", lookup_expr="lte")

    class Meta:
        model = Delivery
        fields = ["farmer", "crop", "status"]
