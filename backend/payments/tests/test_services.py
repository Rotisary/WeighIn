from decimal import Decimal

import pytest
from django.db import IntegrityError
from django.utils import timezone

from common.exceptions import WorkflowError
from deliveries.services import return_delivery
from payments.models import FarmerPayment
from payments.services import create_payment, mark_payment_paid, payment_totals

pytestmark = pytest.mark.django_db

YEAR = timezone.now().year


def pay(delivery, user, price="500"):
    return create_payment(delivery=delivery, user=user, price_per_unit=Decimal(price))


def test_payment_total_is_calculated_from_net_weight(make_assessed_delivery, admin_user):
    delivery = make_assessed_delivery()

    payment = pay(delivery, admin_user)

    assert payment.payment_reference == f"PAY-{YEAR}-00001"
    assert payment.accepted_quantity == Decimal("4500.00")
    assert payment.total_amount == Decimal("2250000.00")
    assert payment.farmer == delivery.farmer
    assert payment.status == FarmerPayment.Status.PENDING
    assert payment.payment_date is None
    assert payment.created_by == admin_user


def test_stored_delivery_is_payable(make_stored_delivery, admin_user):
    assert pay(make_stored_delivery(), admin_user).status == FarmerPayment.Status.PENDING


def test_unpayable_deliveries_are_rejected(
    make_assessed_delivery, make_weighed_delivery, admin_user
):
    rejected = make_assessed_delivery(result="FAILED")
    returned = make_assessed_delivery(result="FAILED")
    return_delivery(delivery=returned, user=admin_user)
    awaiting = make_weighed_delivery()

    for delivery in (rejected, returned, awaiting):
        with pytest.raises(WorkflowError):
            pay(delivery, admin_user)

    assert not FarmerPayment.objects.exists()


def test_a_delivery_has_only_one_payment(make_assessed_delivery, admin_user):
    delivery = make_assessed_delivery()
    pay(delivery, admin_user)

    with pytest.raises(WorkflowError):
        pay(delivery, admin_user)

    assert FarmerPayment.objects.count() == 1


def test_total_is_rounded_half_up_to_kobo(make_assessed_delivery, admin_user):
    delivery = make_assessed_delivery(gross="5500.55", tare="1000.00")

    payment = pay(delivery, admin_user, price="123.45")

    # 4500.55 x 123.45 = 555592.8975
    assert payment.total_amount == Decimal("555592.90")


def test_mark_paid_records_the_date(make_assessed_delivery, admin_user):
    payment = pay(make_assessed_delivery(), admin_user)

    payment = mark_payment_paid(payment=payment)

    assert payment.status == FarmerPayment.Status.PAID
    assert payment.payment_date == timezone.localdate()


def test_a_payment_is_marked_paid_only_once(make_assessed_delivery, admin_user):
    payment = mark_payment_paid(payment=pay(make_assessed_delivery(), admin_user))

    with pytest.raises(WorkflowError):
        mark_payment_paid(payment=payment)


def test_payment_totals(make_assessed_delivery, admin_user):
    pay(make_assessed_delivery(), admin_user)
    pay(make_assessed_delivery(gross="3000", tare="1000"), admin_user)
    mark_payment_paid(payment=pay(make_assessed_delivery(gross="2000", tare="1000"), admin_user))

    totals = payment_totals(FarmerPayment.objects.all())

    assert totals == {
        "pending_count": 2,
        "pending_amount": Decimal("3250000.00"),
        "paid_count": 1,
        "paid_amount": Decimal("500000.00"),
    }


def test_totals_of_nothing_are_zero():
    assert payment_totals(FarmerPayment.objects.none()) == {
        "pending_count": 0,
        "pending_amount": Decimal("0"),
        "paid_count": 0,
        "paid_amount": Decimal("0"),
    }


def test_database_requires_a_date_for_paid_payments(make_assessed_delivery, admin_user):
    payment = pay(make_assessed_delivery(), admin_user)

    with pytest.raises(IntegrityError):
        FarmerPayment.objects.filter(pk=payment.pk).update(status="PAID")
