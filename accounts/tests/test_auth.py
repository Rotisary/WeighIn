import pytest

from conftest import DEFAULT_PASSWORD

pytestmark = pytest.mark.django_db

LOGIN_URL = "/api/v1/auth/login/"
REFRESH_URL = "/api/v1/auth/token/refresh/"
ME_URL = "/api/v1/auth/me/"
CHANGE_PASSWORD_URL = "/api/v1/auth/change-password/"


def login(client, email, password=DEFAULT_PASSWORD):
    return client.post(LOGIN_URL, {"email": email, "password": password}, format="json")


def authenticate(client, user):
    tokens = login(client, user.email).data
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return tokens


# Login and refresh


def test_login_returns_access_and_refresh_tokens(api_client, receiving_officer):
    response = login(api_client, "receiver@example.com")

    assert response.status_code == 200
    assert set(response.data) == {"access", "refresh"}


def test_login_email_is_case_insensitive(api_client, receiving_officer):
    response = login(api_client, "  Receiver@Example.com")

    assert response.status_code == 200


def test_login_with_wrong_password_is_rejected(api_client, receiving_officer):
    response = login(api_client, "receiver@example.com", "wrong-password")

    assert response.status_code == 401
    assert response.data["error"]["code"] == "no_active_account"


def test_inactive_user_cannot_log_in(api_client, make_user):
    make_user("ADMIN", email="gone@example.com", is_active=False)

    response = login(api_client, "gone@example.com")

    assert response.status_code == 401


def test_refresh_returns_a_new_access_token(api_client, receiving_officer):
    refresh = login(api_client, receiving_officer.email).data["refresh"]

    response = api_client.post(REFRESH_URL, {"refresh": refresh}, format="json")

    assert response.status_code == 200
    assert "access" in response.data


def test_refresh_is_rejected_after_user_is_deactivated(api_client, receiving_officer):
    refresh = login(api_client, receiving_officer.email).data["refresh"]
    receiving_officer.is_active = False
    receiving_officer.save()

    response = api_client.post(REFRESH_URL, {"refresh": refresh}, format="json")

    assert response.status_code == 401


# Me


def test_me_requires_authentication(api_client):
    response = api_client.get(ME_URL)

    assert response.status_code == 401
    assert response.data["error"]["code"] == "not_authenticated"


def test_me_returns_the_logged_in_user_without_password(api_client, quality_inspector):
    authenticate(api_client, quality_inspector)

    response = api_client.get(ME_URL)

    assert response.status_code == 200
    assert set(response.data) == {
        "id",
        "email",
        "first_name",
        "last_name",
        "role",
        "is_active",
        "created_at",
        "updated_at",
    }
    assert response.data["email"] == "inspector@example.com"
    assert response.data["role"] == "QUALITY_INSPECTOR"


# Change password


def change_password(client, current, new):
    return client.post(
        CHANGE_PASSWORD_URL,
        {"current_password": current, "new_password": new},
        format="json",
    )


def test_change_password_rejects_wrong_current_password(api_client, admin_user):
    authenticate(api_client, admin_user)

    response = change_password(api_client, "not-my-password", "An0ther-Str0ng-Pass")

    assert response.status_code == 400
    assert "current_password" in response.data["error"]["details"]
    admin_user.refresh_from_db()
    assert admin_user.check_password(DEFAULT_PASSWORD)


def test_change_password_rejects_weak_new_password(api_client, admin_user):
    authenticate(api_client, admin_user)

    response = change_password(api_client, DEFAULT_PASSWORD, "123")

    assert response.status_code == 400
    assert "new_password" in response.data["error"]["details"]
    admin_user.refresh_from_db()
    assert admin_user.check_password(DEFAULT_PASSWORD)


def test_change_password_success(api_client, admin_user):
    authenticate(api_client, admin_user)

    response = change_password(api_client, DEFAULT_PASSWORD, "An0ther-Str0ng-Pass")

    assert response.status_code == 204
    fresh_client = api_client.__class__()
    assert login(fresh_client, admin_user.email, "An0ther-Str0ng-Pass").status_code == 200
    assert login(fresh_client, admin_user.email, DEFAULT_PASSWORD).status_code == 401
