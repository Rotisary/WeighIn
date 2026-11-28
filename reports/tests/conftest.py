from decimal import Decimal

import pytest

from agriculture.models import Crop
from deliveries.services import return_delivery
from farmers.models import Farmer
from payments.services import create_payment, mark_payment_paid


@pytest.fixture
def rice(db):
    return Crop.objects.create(name="Rice", category="Cereal")


@pytest.fixture
def second_farmer(db):
    return Farmer.objects.create(
        farmer_code="FARM-2026-00002",
        first_name="Aisha",
        last_name="Bello",
        phone_number="+2349011112222",
        gender=Farmer.Gender.FEMALE,
        state="Kano",
        lga="Dala",
        address="Dala",
    )


@pytest.fixture
def sample_deliveries(
    make_delivery,
    make_weighed_delivery,
    make_assessed_delivery,
    make_stored_delivery,
    rice,
    second_farmer,
    admin_user,
):
    """One delivery in each main status, across two crops and two farmers.

    Net weights: awaiting 1000, accepted 2000, stored 4500, rejected 500,
    returned 300 (all kg). Payments: accepted delivery pending at 100/kg,
    stored delivery paid at 200/kg.
    """
    registered = make_delivery(delivery_date="2026-01-05")
    awaiting = make_weighed_delivery(gross="2000", tare="1000", delivery_date="2026-01-10")
    accepted = make_assessed_delivery(
        gross="3000", tare="1000", crop=rice, farmer=second_farmer, delivery_date="2026-02-01"
    )
    stored = make_stored_delivery(gross="6000", tare="1500", delivery_date="2026-02-15")
    rejected = make_assessed_delivery(
        result="FAILED", gross="1500", tare="1000", crop=rice, delivery_date="2026-03-01"
    )
    returned = make_assessed_delivery(
        result="FAILED", gross="1300", tare="1000", farmer=second_farmer, delivery_date="2026-03-10"
    )
    return_delivery(delivery=returned, user=admin_user)

    create_payment(delivery=accepted, user=admin_user, price_per_unit=Decimal("100"))
    paid = create_payment(delivery=stored, user=admin_user, price_per_unit=Decimal("200"))
    mark_payment_paid(payment=paid)

    return {
        "registered": registered,
        "awaiting": awaiting,
        "accepted": accepted,
        "stored": stored,
        "rejected": rejected,
        "returned": returned,
    }
