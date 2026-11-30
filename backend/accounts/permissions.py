"""Role-based permission classes.

Combine them with DRF's `|` operator when an endpoint allows several roles,
for example `permission_classes = [IsAdmin | IsReceivingOfficer]`.
"""

from rest_framework.permissions import BasePermission

from .models import User


def has_role(user, role):
    return bool(user and user.is_authenticated and user.is_active and user.role == role)


class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        return has_role(request.user, User.Role.ADMIN)


class IsReceivingOfficer(BasePermission):
    def has_permission(self, request, view):
        return has_role(request.user, User.Role.RECEIVING_OFFICER)


class IsQualityInspector(BasePermission):
    def has_permission(self, request, view):
        return has_role(request.user, User.Role.QUALITY_INSPECTOR)
