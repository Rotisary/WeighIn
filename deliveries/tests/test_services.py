from decimal import Decimal

import pytest
from django.db import IntegrityError
from django.utils import timezone

from common.exceptions import WorkflowError
from deliveries.models import Delivery
from deliveries.services import change_status

pytestmark = pytest.mark.django_db

YEAR = timezone.now().year
Status = Delivery.Status


def test_register_delivery_creates_a_registered_delivery_with_history(
    make_delivery, receiving_officer
):
    delivery = make_delivery()

    assert delivery.delivery_reference == f"DEL-{YEAR}-00001"
    assert delivery.status == Status.REGISTERED
    assert delivery.received_by == receiving_officer
    assert delivery.delivery_date == timezone.localdate()
    history = list(delivery.status_history.all())
    assert len(history) == 1
    assert history[0].from_status is None
    assert history[0].to_status == Status.REGISTERED
    assert history[0].changed_by == receiving_officer


def test_delivery_references_increment(make_delivery):
    make_delivery()

    assert make_delivery().delivery_reference == f"DEL-{YEAR}-00002"


def test_change_status_records_an_allowed_transition(make_delivery, receiving_officer):
    delivery = make_delivery()

    change_status(delivery=delivery, new_status=Status.WEIGHED, user=receiving_officer, note="ok")

    delivery.refresh_from_db()
    assert delivery.status == Status.WEIGHED
    latest = delivery.status_history.last()
    assert (latest.from_status, latest.to_status, latest.note) == (
        Status.REGISTERED,
        Status.WEIGHED,
        "ok",
    )


def test_change_status_rejects_a_skipped_step(make_delivery, receiving_officer):
    delivery = make_delivery()

    with pytest.raises(WorkflowError):
        change_status(delivery=delivery, new_status=Status.ACCEPTED, user=receiving_officer)

    delivery.refresh_from_db()
    assert delivery.status == Status.REGISTERED
    assert delivery.status_history.count() == 1


def test_estimated_quantity_must_be_positive_in_the_database(make_delivery):
    with pytest.raises(IntegrityError):
        make_delivery(estimated_quantity=Decimal("0"))
