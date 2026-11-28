import django_filters

from .models import Crop


class CropFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(lookup_expr="iexact")

    class Meta:
        model = Crop
        fields = ["category", "is_active"]
