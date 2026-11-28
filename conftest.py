"""Fixtures shared by every app's tests."""

import pytest
from rest_framework.test import APIClient

from accounts.models import User

DEFAULT_PASSWORD = "Str0ng-Test-Pass!"


@pytest.fixture(autouse=True)
def fast_password_hashing(settings):
    # Django's default hasher is deliberately slow; tests do not need that.
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def make_user(db):
    counter = {"value": 0}

    def _make_user(role, email=None, password=DEFAULT_PASSWORD, **fields):
        counter["value"] += 1
        email = email or f"user{counter['value']}@example.com"
        fields.setdefault("first_name", "Test")
        fields.setdefault("last_name", f"User{counter['value']}")
        return User.objects.create_user(email, password, role=role, **fields)

    return _make_user


@pytest.fixture
def admin_user(make_user):
    return make_user(User.Role.ADMIN, email="admin@example.com")


@pytest.fixture
def receiving_officer(make_user):
    return make_user(User.Role.RECEIVING_OFFICER, email="receiver@example.com")


@pytest.fixture
def quality_inspector(make_user):
    return make_user(User.Role.QUALITY_INSPECTOR, email="inspector@example.com")
