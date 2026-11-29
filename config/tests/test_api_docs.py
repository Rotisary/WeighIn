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


def test_schema_documents_jwt_auth_and_workflow_examples():
    schema = yaml.safe_load(APIClient().get("/api/schema/").content)

    schemes = schema["components"]["securitySchemes"]
    assert any(s.get("scheme") == "bearer" for s in schemes.values())
    assert "Authorize" in schema["info"]["description"]
    weighing = schema["paths"]["/api/v1/deliveries/{delivery_reference}/weighing/"]["post"]
    examples = weighing["requestBody"]["content"]["application/json"]["examples"]
    assert {"gross_weight": "6000", "tare_weight": "1500"} in [e["value"] for e in examples.values()]
