from decimal import Decimal

import pytest
from django.db import IntegrityError

from common.exceptions import WorkflowError
from deliveries.models import Delivery, QualityAssessment
from deliveries.services import submit_quality_assessment

pytestmark = pytest.mark.django_db

Status = Delivery.Status
PENDING_URL = "/api/v1/quality-assessments/pending/"


def assessment_url(delivery):
    return f"/api/v1/deliveries/{delivery.delivery_reference}/quality-assessment/"


def assessment_payload(**overrides):
    payload = {
        "moisture_content": "12",
        "foreign_matter_percentage": "2",
        "damaged_produce_percentage": "1",
        "quality_grade": "GRADE_A",
        "assessment_result": "PASSED",
        "remarks": "Clean, dry maize",
    }
    payload.update(overrides)
    return payload


def assess(delivery, user, result="PASSED", grade="GRADE_A"):
    return submit_quality_assessment(
        delivery=delivery,
        user=user,
        moisture_content=Decimal("12"),
        foreign_matter_percentage=Decimal("2"),
        damaged_produce_percentage=Decimal("1"),
        quality_grade=grade,
        assessment_result=result,
    )


# Service


@pytest.mark.parametrize(
    "result, grade, expected_status",
    [("PASSED", "GRADE_A", Status.ACCEPTED), ("FAILED", "REJECTED", Status.REJECTED)],
)
def test_assessment_result_sets_delivery_status(
    make_weighed_delivery, quality_inspector, result, grade, expected_status
):
    delivery = make_weighed_delivery()

    assess(delivery, quality_inspector, result=result, grade=grade)

    delivery.refresh_from_db()
    assert delivery.status == expected_status
    latest = delivery.status_history.last()
    assert (latest.from_status, latest.to_status) == (Status.AWAITING_INSPECTION, expected_status)
    assert latest.changed_by == quality_inspector


def test_unweighed_delivery_cannot_be_assessed(make_delivery, quality_inspector):
    delivery = make_delivery()

    with pytest.raises(WorkflowError, match="not been weighed"):
        assess(delivery, quality_inspector)

    assert not QualityAssessment.objects.exists()


def test_a_delivery_is_assessed_only_once(make_weighed_delivery, quality_inspector):
    delivery = make_weighed_delivery()
    assess(delivery, quality_inspector)

    with pytest.raises(WorkflowError):
        assess(delivery, quality_inspector)

    assert QualityAssessment.objects.count() == 1


def test_database_rejects_a_rejected_grade_that_passed(make_weighed_delivery, quality_inspector):
    with pytest.raises(IntegrityError):
        QualityAssessment.objects.create(
            delivery=make_weighed_delivery(),
            moisture_content=Decimal("12"),
            foreign_matter_percentage=Decimal("2"),
            damaged_produce_percentage=Decimal("1"),
            quality_grade="REJECTED",
            assessment_result="PASSED",
            inspected_by=quality_inspector,
            inspection_date="2026-01-01",
        )


# API


@pytest.fixture
def inspector_client(api_client, quality_inspector):
    api_client.force_authenticate(quality_inspector)
    return api_client


def test_inspector_passes_a_delivery(inspector_client, make_weighed_delivery, quality_inspector):
    delivery = make_weighed_delivery()

    response = inspector_client.post(assessment_url(delivery), assessment_payload(), format="json")

    assert response.status_code == 201
    assert response.data["delivery_status"] == "ACCEPTED"
    assert response.data["quality_grade"] == "GRADE_A"
    assert response.data["inspected_by"]["id"] == quality_inspector.pk


def test_inspector_fails_a_delivery(inspector_client, make_weighed_delivery):
    response = inspector_client.post(
        assessment_url(make_weighed_delivery()),
        assessment_payload(quality_grade="REJECTED", assessment_result="FAILED"),
        format="json",
    )

    assert response.status_code == 201
    assert response.data["delivery_status"] == "REJECTED"


@pytest.mark.parametrize("role_fixture", ["receiving_officer", "admin_user"])
def test_only_inspectors_assess(request, api_client, make_weighed_delivery, role_fixture):
    delivery = make_weighed_delivery()
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    response = api_client.post(assessment_url(delivery), assessment_payload(), format="json")

    assert response.status_code == 403
    assert not QualityAssessment.objects.exists()
    delivery.refresh_from_db()
    assert delivery.status == Status.AWAITING_INSPECTION


def test_assessing_an_unweighed_delivery_is_a_conflict(inspector_client, make_delivery):
    delivery = make_delivery()

    response = inspector_client.post(assessment_url(delivery), assessment_payload(), format="json")

    assert response.status_code == 409
    assert response.data["error"]["message"] == "This delivery has not been weighed yet."
    assert not QualityAssessment.objects.exists()


def test_second_assessment_is_a_conflict(inspector_client, make_weighed_delivery):
    delivery = make_weighed_delivery()
    inspector_client.post(assessment_url(delivery), assessment_payload(), format="json")

    response = inspector_client.post(assessment_url(delivery), assessment_payload(), format="json")

    assert response.status_code == 409


@pytest.mark.parametrize(
    "field", ["moisture_content", "foreign_matter_percentage", "damaged_produce_percentage"]
)
@pytest.mark.parametrize("value", ["101", "-1"])
def test_percentages_must_be_between_0_and_100(inspector_client, make_weighed_delivery, field, value):
    response = inspector_client.post(
        assessment_url(make_weighed_delivery()), assessment_payload(**{field: value}), format="json"
    )

    assert response.status_code == 400
    assert field in response.data["error"]["details"]


def test_assessment_result_is_required(inspector_client, make_weighed_delivery):
    payload = assessment_payload()
    del payload["assessment_result"]

    response = inspector_client.post(assessment_url(make_weighed_delivery()), payload, format="json")

    assert response.status_code == 400
    assert "assessment_result" in response.data["error"]["details"]


def test_rejected_grade_cannot_pass(inspector_client, make_weighed_delivery):
    response = inspector_client.post(
        assessment_url(make_weighed_delivery()),
        assessment_payload(quality_grade="REJECTED", assessment_result="PASSED"),
        format="json",
    )

    assert response.status_code == 400
    assert "assessment_result" in response.data["error"]["details"]


@pytest.mark.parametrize("role_fixture", ["admin_user", "receiving_officer", "quality_inspector"])
def test_assessment_is_readable_after_the_decision(
    request, api_client, make_assessed_delivery, role_fixture
):
    delivery = make_assessed_delivery()
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    response = api_client.get(assessment_url(delivery))

    assert response.status_code == 200
    assert response.data["assessment_result"] == "PASSED"


def test_reading_assessment_before_it_exists_is_404(inspector_client, make_weighed_delivery):
    response = inspector_client.get(assessment_url(make_weighed_delivery()))

    assert response.status_code == 404
    assert response.data["error"]["message"] == "This delivery has not been assessed yet."


# Pending list


@pytest.mark.parametrize("role_fixture", ["quality_inspector", "admin_user"])
def test_pending_lists_only_awaiting_deliveries_oldest_first(
    request, api_client, make_delivery, make_weighed_delivery, make_assessed_delivery, role_fixture
):
    first = make_weighed_delivery()
    make_delivery()
    make_assessed_delivery()
    second = make_weighed_delivery()
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    response = api_client.get(PENDING_URL)

    assert response.status_code == 200
    assert [d["delivery_reference"] for d in response.data["results"]] == [
        first.delivery_reference,
        second.delivery_reference,
    ]


def test_receiving_officer_cannot_see_pending_list(api_client, receiving_officer):
    api_client.force_authenticate(receiving_officer)

    assert api_client.get(PENDING_URL).status_code == 403


def test_anonymous_cannot_see_pending_list(api_client):
    assert api_client.get(PENDING_URL).status_code == 401


def test_pending_queue_lists_net_weight_without_a_query_per_row(
    api_client, quality_inspector, make_weighed_delivery, django_assert_max_num_queries
):
    for _ in range(5):
        make_weighed_delivery()
    api_client.force_authenticate(quality_inspector)

    with django_assert_max_num_queries(4):
        response = api_client.get("/api/v1/quality-assessments/pending/")

    assert len(response.data["results"]) == 5
    assert response.data["results"][0]["net_weight"] == "4500.00"
