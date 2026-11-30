from decimal import Decimal

import pytest
from django.db import IntegrityError

from common.exceptions import WorkflowError
from deliveries.models import Delivery, WeighingRecord
from deliveries.services import record_weighing

pytestmark = pytest.mark.django_db

Status = Delivery.Status


def weighing_url(delivery):
    return f"/api/v1/deliveries/{delivery.delivery_reference}/weighing/"


def weigh(delivery, user, gross="6000.00", tare="1500.00"):
    return record_weighing(
        delivery=delivery, user=user, gross_weight=Decimal(gross), tare_weight=Decimal(tare)
    )


# Service


def test_weighing_calculates_net_weight_and_moves_to_inspection(make_delivery, receiving_officer):
    delivery = make_delivery()

    weighing = weigh(delivery, receiving_officer)

    assert weighing.net_weight == Decimal("4500.00")
    assert weighing.weighed_by == receiving_officer
    delivery.refresh_from_db()
    assert delivery.status == Status.AWAITING_INSPECTION
    transitions = [(h.from_status, h.to_status) for h in delivery.status_history.all()]
    assert transitions == [
        (None, Status.REGISTERED),
        (Status.REGISTERED, Status.WEIGHED),
        (Status.WEIGHED, Status.AWAITING_INSPECTION),
    ]


def test_a_delivery_can_only_be_weighed_once(make_delivery, receiving_officer):
    delivery = make_delivery()
    weigh(delivery, receiving_officer)

    with pytest.raises(WorkflowError):
        weigh(delivery, receiving_officer)

    assert WeighingRecord.objects.count() == 1


def test_only_registered_deliveries_can_be_weighed(make_delivery, receiving_officer):
    delivery = make_delivery()
    Delivery.objects.filter(pk=delivery.pk).update(status=Status.ACCEPTED)

    with pytest.raises(WorkflowError):
        weigh(delivery, receiving_officer)

    assert not WeighingRecord.objects.exists()


def test_database_rejects_tare_not_below_gross(make_delivery, receiving_officer):
    delivery = make_delivery()

    with pytest.raises(IntegrityError):
        WeighingRecord.objects.create(
            delivery=delivery,
            gross_weight=Decimal("1000"),
            tare_weight=Decimal("1000"),
            net_weight=Decimal("0"),
            weighed_by=receiving_officer,
            weighing_date="2026-01-01",
        )


# API


@pytest.fixture
def officer_client(api_client, receiving_officer):
    api_client.force_authenticate(receiving_officer)
    return api_client


def test_officer_records_weighing(officer_client, make_delivery):
    delivery = make_delivery()

    response = officer_client.post(
        weighing_url(delivery), {"gross_weight": "6000", "tare_weight": "1500"}, format="json"
    )

    assert response.status_code == 201
    assert response.data["net_weight"] == "4500.00"
    assert response.data["delivery_status"] == "AWAITING_INSPECTION"
    assert response.data["delivery_reference"] == delivery.delivery_reference


def test_matching_net_weight_is_accepted(officer_client, make_delivery):
    response = officer_client.post(
        weighing_url(make_delivery()),
        {"gross_weight": "5500", "tare_weight": "1500", "net_weight": "4000"},
        format="json",
    )

    assert response.status_code == 201
    assert response.data["net_weight"] == "4000.00"


def test_mismatched_net_weight_is_rejected(officer_client, make_delivery):
    delivery = make_delivery()

    response = officer_client.post(
        weighing_url(delivery),
        {"gross_weight": "5500", "tare_weight": "1500", "net_weight": "5000"},
        format="json",
    )

    assert response.status_code == 400
    assert "net_weight" in response.data["error"]["details"]
    assert not WeighingRecord.objects.exists()


def test_gross_smaller_than_tare_is_rejected_and_nothing_changes(officer_client, make_delivery):
    delivery = make_delivery()

    response = officer_client.post(
        weighing_url(delivery), {"gross_weight": "1000", "tare_weight": "1500"}, format="json"
    )

    assert response.status_code == 400
    assert "tare_weight" in response.data["error"]["details"]
    assert not WeighingRecord.objects.exists()
    delivery.refresh_from_db()
    assert delivery.status == Status.REGISTERED
    assert delivery.status_history.count() == 1


@pytest.mark.parametrize(
    "gross, tare, field",
    [("1500", "1500", "tare_weight"), ("0", "0", "gross_weight"), ("1000", "-1", "tare_weight")],
)
def test_invalid_weights_are_rejected(officer_client, make_delivery, gross, tare, field):
    response = officer_client.post(
        weighing_url(make_delivery()), {"gross_weight": gross, "tare_weight": tare}, format="json"
    )

    assert response.status_code == 400
    assert field in response.data["error"]["details"]


def test_weighing_twice_is_a_conflict(officer_client, make_delivery):
    delivery = make_delivery()
    body = {"gross_weight": "6000", "tare_weight": "1500"}
    officer_client.post(weighing_url(delivery), body, format="json")

    response = officer_client.post(weighing_url(delivery), body, format="json")

    assert response.status_code == 409
    assert response.data["error"]["code"] == "workflow_conflict"


@pytest.mark.parametrize("role_fixture", ["admin_user", "quality_inspector"])
def test_only_receiving_officers_record_weighing(request, api_client, make_delivery, role_fixture):
    delivery = make_delivery()
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    response = api_client.post(
        weighing_url(delivery), {"gross_weight": "6000", "tare_weight": "1500"}, format="json"
    )

    assert response.status_code == 403


def test_officer_cannot_weigh_another_officers_delivery(api_client, make_delivery, make_user):
    delivery = make_delivery()
    api_client.force_authenticate(make_user("RECEIVING_OFFICER"))

    response = api_client.post(
        weighing_url(delivery), {"gross_weight": "6000", "tare_weight": "1500"}, format="json"
    )

    assert response.status_code == 404


@pytest.mark.parametrize("role_fixture", ["admin_user", "receiving_officer", "quality_inspector"])
def test_weighing_record_is_readable_in_scope(request, api_client, make_weighed_delivery, role_fixture):
    delivery = make_weighed_delivery()
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    response = api_client.get(weighing_url(delivery))

    assert response.status_code == 200
    assert response.data["gross_weight"] == "6000.00"
    assert response.data["net_weight"] == "4500.00"


def test_reading_weighing_before_it_exists_is_404(officer_client, make_delivery):
    response = officer_client.get(weighing_url(make_delivery()))

    assert response.status_code == 404
    assert response.data["error"]["message"] == "This delivery has not been weighed yet."
