import yaml
from rest_framework.test import APIClient


def test_openapi_schema_is_public():
    response = APIClient().get("/api/schema/")

    assert response.status_code == 200
    schema = yaml.safe_load(response.content)
    assert schema["info"]["title"] == "WeighIn API"


def test_swagger_ui_is_public():
    response = APIClient().get("/api/docs/")

    assert response.status_code == 200
    assert "text/html" in response["Content-Type"]
