# WeighIn

Agricultural Produce Delivery and Quality Assessment Management System.

WeighIn is a backend-only REST API that digitises how an agro-processing company
receives produce from smallholder farmers: registering farmers and deliveries,
weighing produce, recording quality inspections, storing accepted produce in
warehouses, returning rejected produce, and tracking the payments owed to
farmers. Staff use it through three roles: administrator, receiving officer and
quality inspector.

## Tech stack

- Python 3.13
- Django 6.1 and Django REST Framework
- SimpleJWT for token authentication
- drf-spectacular for OpenAPI / Swagger documentation
- django-environ for configuration
- django-filter for list filtering
- SQLite for development (PostgreSQL when deployed)
- pytest and pytest-django for tests

## Setup

1. Create and activate a virtual environment:

   ```bash
   python -m venv .venv
   # PowerShell
   .venv\Scripts\Activate.ps1
   # Git Bash / macOS / Linux
   source .venv/Scripts/activate   # or .venv/bin/activate
   ```

2. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

3. Create your local environment file and give it a secret key:

   ```bash
   cp .env.example .env
   python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
   ```

   Paste the generated key into `.env` as `SECRET_KEY='<key>'` (keep the
   quotes).

4. Start the development server:

   ```bash
   python manage.py runserver
   ```

## Environment variables

| Name | Required | Default | Purpose |
|---|---|---|---|
| `SECRET_KEY` | yes | none | Django secret key |
| `DEBUG` | no | `False` | Debug mode (`True` for development) |
| `ALLOWED_HOSTS` | no | empty | Comma-separated host names |
| `DATABASE_URL` | no | SQLite file `db.sqlite3` | Database URL; PostgreSQL only when deployed |

## API documentation

- Swagger UI: http://127.0.0.1:8000/api/docs/
- OpenAPI schema: http://127.0.0.1:8000/api/schema/

All API endpoints live under `/api/v1/`.

## Running tests

```bash
pytest
```

## Coming in later features

- Database setup and migration commands
- Sample accounts for each user role
- A walkthrough of the complete delivery workflow
