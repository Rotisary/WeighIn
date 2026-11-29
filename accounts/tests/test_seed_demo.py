import io

import pytest
from django.core.management import CommandError, call_command

from accounts.models import User
from agriculture.models import Crop
from farmers.models import Farmer
from warehouse.models import Warehouse

pytestmark = pytest.mark.django_db


@pytest.fixture
def debug_on(settings):
    settings.DEBUG = True


def seed():
    call_command("seed_demo", stdout=io.StringIO())


def test_seed_demo_creates_sample_data(debug_on):
    seed()

    roles = dict(User.objects.values_list("email", "role"))
    assert roles == {
        "admin@example.com": "ADMIN",
        "receiver@example.com": "RECEIVING_OFFICER",
        "inspector@example.com": "QUALITY_INSPECTOR",
    }
    assert User.objects.get(email="receiver@example.com").check_password("WeighIn-Receiver-2026")
    assert User.objects.get(email="admin@example.com").is_superuser
    assert Crop.objects.count() == 6
    assert Warehouse.objects.count() == 1
    assert Farmer.objects.count() == 3
    assert all(code.startswith("FARM-") for code in Farmer.objects.values_list("farmer_code", flat=True))


def test_seed_demo_is_idempotent_and_keeps_existing_passwords(debug_on):
    seed()
    admin = User.objects.get(email="admin@example.com")
    admin.set_password("Changed-Password-1")
    admin.save()

    seed()

    assert User.objects.count() == 3
    assert Crop.objects.count() == 6
    assert Warehouse.objects.count() == 1
    assert Farmer.objects.count() == 3
    admin.refresh_from_db()
    assert admin.check_password("Changed-Password-1")


def test_seed_demo_refuses_to_run_without_debug(settings):
    settings.DEBUG = False

    with pytest.raises(CommandError):
        seed()

    assert not User.objects.exists()


def test_seed_demo_reuses_a_crop_entered_in_another_case(debug_on):
    Crop.objects.create(name="maize", category="Cereal")

    seed()

    assert Crop.objects.filter(name__iexact="maize").count() == 1
    assert Crop.objects.count() == 6
    assert Farmer.objects.count() == 3


def test_seed_demo_handles_duplicate_warehouse_names(debug_on):
    Warehouse.objects.create(name="Main Maize Warehouse", location="Zaria")
    Warehouse.objects.create(name="Main Maize Warehouse", location="Kaduna")

    seed()

    assert Warehouse.objects.count() == 2
    assert Farmer.objects.count() == 3
