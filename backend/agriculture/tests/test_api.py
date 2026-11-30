import pytest

from agriculture.models import Crop

pytestmark = pytest.mark.django_db

CROPS_URL = "/api/v1/crops/"


def crop_url(crop_id):
    return f"{CROPS_URL}{crop_id}/"


@pytest.fixture
def admin_client(api_client, admin_user):
    api_client.force_authenticate(admin_user)
    return api_client


@pytest.fixture
def maize():
    return Crop.objects.create(name="Maize", category="Cereal")


@pytest.fixture
def cassava():
    return Crop.objects.create(name="Cassava", category="Tuber")


def test_admin_registers_a_crop(admin_client):
    response = admin_client.post(
        CROPS_URL,
        {"name": "Soybeans", "category": "Legume", "description": "Dry beans"},
        format="json",
    )

    assert response.status_code == 201
    assert response.data["default_unit"] == "KG"
    assert response.data["is_active"] is True


def test_duplicate_name_in_any_case_is_rejected(admin_client, maize):
    response = admin_client.post(CROPS_URL, {"name": " maize ", "category": "Cereal"}, format="json")

    assert response.status_code == 400
    assert "name" in response.data["error"]["details"]


def test_renaming_to_an_existing_name_is_rejected(admin_client, maize, cassava):
    response = admin_client.patch(crop_url(cassava.pk), {"name": "MAIZE"}, format="json")

    assert response.status_code == 400


def test_list_is_ordered_by_name_and_searchable(admin_client, maize, cassava):
    listed = admin_client.get(CROPS_URL)
    searched = admin_client.get(CROPS_URL, {"search": "mai"})
    by_category = admin_client.get(CROPS_URL, {"category": "cereal"})

    assert [crop["name"] for crop in listed.data["results"]] == ["Cassava", "Maize"]
    assert [crop["name"] for crop in searched.data["results"]] == ["Maize"]
    assert [crop["name"] for crop in by_category.data["results"]] == ["Maize"]


def test_update_changes_description_but_not_status(admin_client, maize):
    response = admin_client.patch(
        crop_url(maize.pk), {"description": "Yellow maize", "is_active": False}, format="json"
    )

    assert response.status_code == 200
    maize.refresh_from_db()
    assert maize.description == "Yellow maize"
    assert maize.is_active is True


def test_admin_deactivates_a_crop_that_stays_listed(admin_client, maize):
    response = admin_client.post(f"{crop_url(maize.pk)}deactivate/")

    assert response.status_code == 200
    assert response.data["is_active"] is False
    assert admin_client.get(CROPS_URL).data["count"] == 1


def test_put_and_delete_are_not_allowed(admin_client, maize):
    assert admin_client.put(crop_url(maize.pk), {}, format="json").status_code == 405
    assert admin_client.delete(crop_url(maize.pk)).status_code == 405


def test_receiving_officer_sees_only_active_crops(api_client, maize, cassava, receiving_officer):
    cassava.is_active = False
    cassava.save()
    api_client.force_authenticate(receiving_officer)

    listed = api_client.get(CROPS_URL)

    assert [crop["name"] for crop in listed.data["results"]] == ["Maize"]
    assert api_client.get(crop_url(maize.pk)).status_code == 200
    assert api_client.get(crop_url(cassava.pk)).status_code == 404


def test_receiving_officer_cannot_change_crops(api_client, maize, receiving_officer):
    api_client.force_authenticate(receiving_officer)

    assert api_client.post(CROPS_URL, {"name": "Rice", "category": "Cereal"}, format="json").status_code == 403
    assert api_client.patch(crop_url(maize.pk), {"description": "x"}, format="json").status_code == 403
    assert api_client.post(f"{crop_url(maize.pk)}deactivate/").status_code == 403


def test_quality_inspector_and_anonymous_are_rejected(api_client, maize, quality_inspector):
    assert api_client.get(CROPS_URL).status_code == 401

    api_client.force_authenticate(quality_inspector)
    assert api_client.get(CROPS_URL).status_code == 403
