from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.views import exception_handler


class WorkflowError(APIException):
    """Raised by service functions when an operation breaks a workflow rule."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "workflow_conflict"
    default_detail = "This operation is not allowed in the current state."


def api_exception_handler(exc, context):
    """Return every API error as {"error": {"code", "message", "details"}}."""
    response = exception_handler(exc, context)
    if response is None:
        return None

    if isinstance(exc, ValidationError):
        error = {
            "code": "validation_error",
            "message": "Invalid input.",
            "details": response.data,
        }
    else:
        detail = response.data.get("detail", "")
        error = {
            "code": getattr(detail, "code", "error"),
            "message": str(detail),
            "details": {},
        }

    response.data = {"error": error}
    return response
