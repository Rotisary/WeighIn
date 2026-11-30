import pytest
from django.db import IntegrityError

from accounts.models import User

pytestmark = pytest.mark.django_db


def test_create_user_normalizes_email_and_hashes_password():
    user = User.objects.create_user(
        "  Ada.Officer@Example.COM ",
        "S3cure-pass!",
        role=User.Role.RECEIVING_OFFICER,
        first_name="Ada",
        last_name="Officer",
    )

    assert user.email == "ada.officer@example.com"
    assert user.check_password("S3cure-pass!")
    assert user.password != "S3cure-pass!"
    assert user.is_active is True
    assert user.is_staff is False


def test_duplicate_email_in_any_case_is_rejected():
    User.objects.create_user("dup@example.com", "pass", role=User.Role.ADMIN)

    with pytest.raises(IntegrityError):
        User.objects.create_user("DUP@example.com", "pass", role=User.Role.ADMIN)


def test_create_user_requires_a_role():
    with pytest.raises(ValueError):
        User.objects.create_user("norole@example.com", "pass")


def test_create_superuser_is_an_admin_with_staff_access():
    user = User.objects.create_superuser(
        "root@example.com", "pass", first_name="Root", last_name="Admin"
    )

    assert user.role == User.Role.ADMIN
    assert user.is_staff is True
    assert user.is_superuser is True
