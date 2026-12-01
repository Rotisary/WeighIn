import pytest

pytestmark = pytest.mark.django_db

ACTIVITY_URL = "/api/v1/dashboard/activity/"


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


def test_activity_lists_status_changes_newest_first(admin_client, make_assessed_delivery, quality_inspector):
    delivery = make_assessed_delivery()

    response = admin_client.get(ACTIVITY_URL)

    assert response.status_code == 200
    assert response.data["count"] == 4
    rows = response.data["results"]
    assert [(row["from_status"], row["to_status"]) for row in rows] == [
        ("AWAITING_INSPECTION", "ACCEPTED"),
        ("WEIGHED", "AWAITING_INSPECTION"),
        ("REGISTERED", "WEIGHED"),
        (None, "REGISTERED"),
    ]
    newest = rows[0]
    assert set(newest) == {"delivery_reference", "from_status", "to_status", "changed_by", "changed_at"}
    assert newest["delivery_reference"] == delivery.delivery_reference
    assert newest["changed_by"] == {"id": quality_inspector.id, "full_name": quality_inspector.full_name}


def test_activity_is_paginated(admin_client, make_delivery):
    for _ in range(25):
        make_delivery()

    response = admin_client.get(ACTIVITY_URL)

    assert response.data["count"] == 25
    assert len(response.data["results"]) == 20
    assert response.data["next"] is not None
    assert len(admin_client.get(ACTIVITY_URL, {"page": 2}).data["results"]) == 5


def test_activity_needs_a_fixed_number_of_queries(admin_client, make_delivery, django_assert_max_num_queries):
    for _ in range(10):
        make_delivery()

    with django_assert_max_num_queries(3):
        admin_client.get(ACTIVITY_URL)


@pytest.mark.parametrize("role_fixture", ["receiving_officer", "quality_inspector"])
def test_activity_is_admin_only(request, api_client, role_fixture):
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    assert api_client.get(ACTIVITY_URL).status_code == 403


def test_anonymous_is_rejected(api_client):
    assert api_client.get(ACTIVITY_URL).status_code == 401
