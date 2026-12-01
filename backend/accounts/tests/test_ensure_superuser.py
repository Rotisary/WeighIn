import io

import pytest
from django.core.management import CommandError, call_command

from accounts.models import User

pytestmark = pytest.mark.django_db

PASSWORD = "Harvest-Scale-2026"


@pytest.fixture
def admin_env(monkeypatch):
    monkeypatch.setenv("DJANGO_SUPERUSER_EMAIL", "owner@weighin.test")
    monkeypatch.setenv("DJANGO_SUPERUSER_PASSWORD", PASSWORD)
    monkeypatch.setenv("DJANGO_SUPERUSER_FIRST_NAME", "Kemi")
    monkeypatch.setenv("DJANGO_SUPERUSER_LAST_NAME", "Adeyemi")


def ensure():
    call_command("ensure_superuser", stdout=io.StringIO())


def test_creates_an_admin_superuser_from_the_environment(admin_env):
    ensure()

    user = User.objects.get()
    assert user.email == "owner@weighin.test"
    assert user.is_superuser and user.is_staff
    assert user.role == User.Role.ADMIN
    assert user.check_password(PASSWORD)


def test_skips_when_a_superuser_exists_and_keeps_its_password(admin_env):
    ensure()
    user = User.objects.get()
    user.set_password("Changed-Password-1")
    user.save()

    ensure()

    assert User.objects.count() == 1
    user.refresh_from_db()
    assert user.check_password("Changed-Password-1")


def test_skips_without_variables_when_a_superuser_exists():
    User.objects.create_superuser("first@weighin.test", PASSWORD, first_name="A", last_name="B")

    ensure()

    assert User.objects.count() == 1


def test_fails_when_no_superuser_exists_and_variables_are_missing(admin_env, monkeypatch):
    monkeypatch.delenv("DJANGO_SUPERUSER_PASSWORD")

    with pytest.raises(CommandError, match="DJANGO_SUPERUSER_PASSWORD"):
        ensure()

    assert not User.objects.exists()


def test_rejects_a_weak_password(admin_env, monkeypatch):
    monkeypatch.setenv("DJANGO_SUPERUSER_PASSWORD", "password")

    with pytest.raises(CommandError):
        ensure()

    assert not User.objects.exists()
