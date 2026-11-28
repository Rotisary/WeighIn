from types import SimpleNamespace

import pytest
from django.contrib.auth.models import AnonymousUser

from accounts.permissions import IsAdmin, IsQualityInspector, IsReceivingOfficer

PERMISSION_FOR_ROLE = {
    "admin_user": IsAdmin,
    "receiving_officer": IsReceivingOfficer,
    "quality_inspector": IsQualityInspector,
}


def allowed(permission_class, user):
    request = SimpleNamespace(user=user)
    return permission_class().has_permission(request, view=None)


@pytest.mark.parametrize("user_fixture", PERMISSION_FOR_ROLE)
@pytest.mark.parametrize("permission_class", PERMISSION_FOR_ROLE.values())
def test_each_permission_allows_only_its_own_role(request, user_fixture, permission_class):
    user = request.getfixturevalue(user_fixture)

    expected = PERMISSION_FOR_ROLE[user_fixture] is permission_class
    assert allowed(permission_class, user) is expected


@pytest.mark.parametrize("permission_class", PERMISSION_FOR_ROLE.values())
def test_anonymous_user_is_denied(permission_class):
    assert allowed(permission_class, AnonymousUser()) is False


@pytest.mark.django_db
def test_inactive_user_is_denied(make_user):
    user = make_user("ADMIN", is_active=False)

    assert allowed(IsAdmin, user) is False
