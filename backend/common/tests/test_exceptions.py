from django.http import Http404
from rest_framework.exceptions import (
    NotAuthenticated,
    NotFound,
    PermissionDenied,
    ValidationError,
)

from common.exceptions import WorkflowError, api_exception_handler


def handle(exc):
    return api_exception_handler(exc, {})


def test_validation_error_returns_field_errors():
    response = handle(ValidationError({"gross_weight": ["Must be greater than zero."]}))

    assert response.status_code == 400
    assert response.data == {
        "error": {
            "code": "validation_error",
            "message": "Invalid input.",
            "details": {"gross_weight": ["Must be greater than zero."]},
        }
    }


def test_not_authenticated_returns_401():
    response = handle(NotAuthenticated())

    assert response.status_code == 401
    assert response.data["error"]["code"] == "not_authenticated"
    assert response.data["error"]["details"] == {}


def test_permission_denied_returns_403():
    response = handle(PermissionDenied())

    assert response.status_code == 403
    assert response.data["error"]["code"] == "permission_denied"


def test_not_found_returns_404():
    response = handle(NotFound())

    assert response.status_code == 404
    assert response.data["error"]["code"] == "not_found"


def test_django_http404_returns_404():
    response = handle(Http404())

    assert response.status_code == 404
    assert response.data["error"]["code"] == "not_found"


def test_workflow_error_returns_409_with_message():
    response = handle(WorkflowError("Delivery has not been weighed."))

    assert response.status_code == 409
    assert response.data == {
        "error": {
            "code": "workflow_conflict",
            "message": "Delivery has not been weighed.",
            "details": {},
        }
    }


def test_unhandled_exception_is_left_to_django():
    assert handle(ValueError("boom")) is None
