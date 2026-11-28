import django_filters

from .models import Delivery


class DeliveryFilter(django_filters.FilterSet):
    delivery_date_after = django_filters.DateFilter(field_name="delivery_date", lookup_expr="gte")
    delivery_date_before = django_filters.DateFilter(field_name="delivery_date", lookup_expr="lte")

    class Meta:
        model = Delivery
        fields = ["farmer", "crop", "status", "received_by", "delivery_date"]
