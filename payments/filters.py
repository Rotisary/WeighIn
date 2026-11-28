import django_filters

from .models import FarmerPayment


class FarmerPaymentFilter(django_filters.FilterSet):
    payment_date_after = django_filters.DateFilter(field_name="payment_date", lookup_expr="gte")
    payment_date_before = django_filters.DateFilter(field_name="payment_date", lookup_expr="lte")

    class Meta:
        model = FarmerPayment
        fields = ["status", "farmer"]
