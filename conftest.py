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


@pytest.fixture
def farmer(db):
    from farmers.models import Farmer

    return Farmer.objects.create(
        farmer_code="FARM-2026-00001",
        first_name="John",
        last_name="Okafor",
        phone_number="+2348031234567",
        gender=Farmer.Gender.MALE,
        state="Kaduna",
        lga="Zaria",
        address="Samaru community",
    )


@pytest.fixture
def crop(db):
    from agriculture.models import Crop

    return Crop.objects.create(name="Maize", category="Cereal")


@pytest.fixture
def make_delivery(farmer, crop, receiving_officer):
    """Register a delivery through the service, as a receiving officer would."""
    from deliveries.services import register_delivery

    def _make_delivery(user=None, **fields):
        fields.setdefault("estimated_quantity", "4500.00")
        fields.setdefault("delivery_location", "Zaria collection centre")
        fields.setdefault("farmer", farmer)
        fields.setdefault("crop", crop)
        return register_delivery(user=user or receiving_officer, **fields)

    return _make_delivery


@pytest.fixture
def make_weighed_delivery(make_delivery, receiving_officer):
    """Register and weigh a delivery, leaving it AWAITING_INSPECTION."""
    from decimal import Decimal

    from deliveries.services import record_weighing

    def _make_weighed_delivery(gross="6000.00", tare="1500.00", **delivery_fields):
        delivery = make_delivery(**delivery_fields)
        record_weighing(
            delivery=delivery,
            user=delivery.received_by,
            gross_weight=Decimal(gross),
            tare_weight=Decimal(tare),
        )
        delivery.refresh_from_db()
        return delivery

    return _make_weighed_delivery


@pytest.fixture
def make_assessed_delivery(make_weighed_delivery, quality_inspector):
    """Weigh and assess a delivery: PASSED leaves it ACCEPTED, FAILED leaves it REJECTED."""
    from decimal import Decimal

    from deliveries.services import submit_quality_assessment

    def _make_assessed_delivery(result="PASSED", grade=None, **weighed_fields):
        delivery = make_weighed_delivery(**weighed_fields)
        submit_quality_assessment(
            delivery=delivery,
            user=quality_inspector,
            moisture_content=Decimal("12.00"),
            foreign_matter_percentage=Decimal("2.00"),
            damaged_produce_percentage=Decimal("1.00"),
            quality_grade=grade or ("GRADE_A" if result == "PASSED" else "REJECTED"),
            assessment_result=result,
        )
        delivery.refresh_from_db()
        return delivery

    return _make_assessed_delivery


@pytest.fixture
def warehouse(db):
    from warehouse.models import Warehouse

    return Warehouse.objects.create(name="Main Maize Warehouse", location="Zaria")


@pytest.fixture
def make_stored_delivery(make_assessed_delivery, warehouse, admin_user):
    """An accepted delivery stored in full in the default warehouse."""
    from warehouse.services import record_warehouse_intake

    def _make_stored_delivery(**weighed_fields):
        delivery = make_assessed_delivery(**weighed_fields)
        record_warehouse_intake(
            delivery=delivery,
            user=admin_user,
            warehouse=warehouse,
            quantity_stored=delivery.weighing.net_weight,
        )
        delivery.refresh_from_db()
        return delivery

    return _make_stored_delivery
