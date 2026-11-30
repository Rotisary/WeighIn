import django_filters

from .models import Farmer


class FarmerFilter(django_filters.FilterSet):
    state = django_filters.CharFilter(lookup_expr="iexact")
    lga = django_filters.CharFilter(lookup_expr="iexact")

    class Meta:
        model = Farmer
        fields = ["state", "lga", "gender", "is_active"]
