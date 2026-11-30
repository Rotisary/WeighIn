import pytest

from accounts.models import User
from conftest import DEFAULT_PASSWORD

pytestmark = pytest.mark.django_db

USERS_URL = "/api/v1/users/"


def user_url(user):
    return f"{USERS_URL}{user.pk}/"


def new_user_payload(**overrides):
    payload = {
        "email": "New.Officer@Example.com",
        "first_name": "Ngozi",
        "last_name": "Eze",
        "role": "RECEIVING_OFFICER",
        "password": "Harvest-Season-2026",
    }
    payload.update(overrides)
    return payload


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


# Create


def test_admin_creates_a_user(admin_client):
    response = admin_client.post(USERS_URL, new_user_payload(), format="json")

    assert response.status_code == 201
    assert response.data["email"] == "new.officer@example.com"
    assert response.data["role"] == "RECEIVING_OFFICER"
    assert "password" not in response.data
    user = User.objects.get(email="new.officer@example.com")
    assert user.check_password("Harvest-Season-2026")


def test_create_rejects_duplicate_email_in_another_case(admin_client, receiving_officer):
    response = admin_client.post(
        USERS_URL, new_user_payload(email="RECEIVER@example.com"), format="json"
    )

    assert response.status_code == 400
    assert "email" in response.data["error"]["details"]


def test_create_rejects_weak_password(admin_client):
    response = admin_client.post(USERS_URL, new_user_payload(password="123"), format="json")

    assert response.status_code == 400
    assert "password" in response.data["error"]["details"]
    assert not User.objects.filter(email="new.officer@example.com").exists()


def test_create_rejects_unknown_role(admin_client):
    response = admin_client.post(USERS_URL, new_user_payload(role="FARMER"), format="json")

    assert response.status_code == 400
    assert "role" in response.data["error"]["details"]


# List, retrieve, update


def test_list_is_paginated_and_filters_by_role(admin_client, receiving_officer, quality_inspector):
    response = admin_client.get(USERS_URL, {"role": "QUALITY_INSPECTOR"})

    assert response.status_code == 200
    assert response.data["count"] == 1
    assert response.data["results"][0]["email"] == "inspector@example.com"


def test_search_finds_users_by_name(admin_client, make_user):
    make_user("RECEIVING_OFFICER", first_name="Chinedu", last_name="Obi")

    response = admin_client.get(USERS_URL, {"search": "chinedu"})

    assert [user["first_name"] for user in response.data["results"]] == ["Chinedu"]


def test_admin_retrieves_a_user(admin_client, receiving_officer):
    response = admin_client.get(user_url(receiving_officer))

    assert response.status_code == 200
    assert response.data["email"] == "receiver@example.com"


def test_admin_updates_names_and_role(admin_client, receiving_officer):
    response = admin_client.patch(
        user_url(receiving_officer),
        {"first_name": "Amaka", "role": "QUALITY_INSPECTOR"},
        format="json",
    )

    assert response.status_code == 200
    receiving_officer.refresh_from_db()
    assert receiving_officer.first_name == "Amaka"
    assert receiving_officer.role == User.Role.QUALITY_INSPECTOR


def test_update_ignores_status_and_password(admin_client, receiving_officer):
    admin_client.patch(
        user_url(receiving_officer),
        {"is_active": False, "password": "Changed-Password-99"},
        format="json",
    )

    receiving_officer.refresh_from_db()
    assert receiving_officer.is_active is True
    assert receiving_officer.check_password(DEFAULT_PASSWORD)


def test_put_and_delete_are_not_allowed(admin_client, receiving_officer):
    assert admin_client.put(user_url(receiving_officer), {}, format="json").status_code == 405
    assert admin_client.delete(user_url(receiving_officer)).status_code == 405


# Access control


@pytest.mark.parametrize("role_fixture", ["receiving_officer", "quality_inspector"])
def test_non_admins_are_forbidden(request, api_client, role_fixture, admin_user):
    api_client.force_authenticate(request.getfixturevalue(role_fixture))

    assert api_client.get(USERS_URL).status_code == 403
    assert api_client.post(USERS_URL, new_user_payload(), format="json").status_code == 403
    assert api_client.get(user_url(admin_user)).status_code == 403


def test_anonymous_requests_are_rejected(api_client):
    response = api_client.get(USERS_URL)

    assert response.status_code == 401


# Deactivate


def test_admin_deactivates_a_user(api_client, admin_client, receiving_officer):
    officer_token = api_client.post(
        "/api/v1/auth/login/",
        {"email": receiving_officer.email, "password": DEFAULT_PASSWORD},
        format="json",
    ).data["access"]

    response = admin_client.post(f"{user_url(receiving_officer)}deactivate/")

    assert response.status_code == 200
    assert response.data["is_active"] is False

    officer_client = api_client.__class__()
    login = officer_client.post(
        "/api/v1/auth/login/",
        {"email": receiving_officer.email, "password": DEFAULT_PASSWORD},
        format="json",
    )
    assert login.status_code == 401
    officer_client.credentials(HTTP_AUTHORIZATION=f"Bearer {officer_token}")
    assert officer_client.get("/api/v1/auth/me/").status_code == 401


def test_deactivated_user_stays_in_the_list(admin_client, receiving_officer):
    admin_client.post(f"{user_url(receiving_officer)}deactivate/")

    response = admin_client.get(USERS_URL, {"is_active": "false"})

    assert [user["email"] for user in response.data["results"]] == ["receiver@example.com"]


def test_admin_cannot_deactivate_themselves(admin_client, admin_user):
    response = admin_client.post(f"{user_url(admin_user)}deactivate/")

    assert response.status_code == 409
    assert response.data["error"]["code"] == "workflow_conflict"
    admin_user.refresh_from_db()
    assert admin_user.is_active is True


def test_non_admin_cannot_deactivate(api_client, receiving_officer, quality_inspector):
    api_client.force_authenticate(receiving_officer)

    response = api_client.post(f"{user_url(quality_inspector)}deactivate/")

    assert response.status_code == 403
