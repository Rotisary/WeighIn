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

4. Set up the database (SQLite, `db.sqlite3` in the project root) and create
   an administrator account:

   ```bash
   python manage.py migrate
   python manage.py createsuperuser
   ```

   `createsuperuser` asks for an email, first name, last name and password, and
   creates a user with the `ADMIN` role.

5. Start the development server:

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
| `JWT_ACCESS_MINUTES` | no | `60` | Access token lifetime in minutes |
| `JWT_REFRESH_DAYS` | no | `1` | Refresh token lifetime in days |

## API documentation

- Swagger UI: http://127.0.0.1:8000/api/docs/
- OpenAPI schema: http://127.0.0.1:8000/api/schema/

All API endpoints live under `/api/v1/`.

## Authentication

Log in with email and password to get a JWT pair:

```bash
curl -X POST http://127.0.0.1:8000/api/v1/auth/login/   -H "Content-Type: application/json"   -d '{"email": "admin@example.com", "password": "<password>"}'
```

Send the `access` token on every other request as
`Authorization: Bearer <access>`. In Swagger UI, click **Authorize** and paste
the access token. Use `POST /api/v1/auth/token/refresh/` with the `refresh`
token to get a new access token.

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/auth/login/` | Email + password -> `access` and `refresh` tokens |
| `POST /api/v1/auth/token/refresh/` | Refresh token -> new access token |
| `GET /api/v1/auth/me/` | The logged-in user's account |
| `POST /api/v1/auth/change-password/` | Change your password (`current_password`, `new_password`) |

## User management (administrators only)

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/users/` | List users (`?role=`, `?is_active=`, `?search=`, `?ordering=`) |
| `POST /api/v1/users/` | Create a user with `email`, `first_name`, `last_name`, `role`, `password` |
| `GET /api/v1/users/{id}/` | Get one user |
| `PATCH /api/v1/users/{id}/` | Update `email`, names or `role` |
| `POST /api/v1/users/{id}/deactivate/` | Deactivate a user (users are never deleted) |

Roles: `ADMIN`, `RECEIVING_OFFICER`, `QUALITY_INSPECTOR`.

## Farmers

| Endpoint | Who | Purpose |
|---|---|---|
| `GET /api/v1/farmers/` | admin, receiving officer (active farmers only) | List farmers (`?search=`, `?state=`, `?lga=`, `?gender=`, `?is_active=`) |
| `POST /api/v1/farmers/` | admin | Register a farmer; a `FARM-YYYY-NNNNN` code is generated |
| `GET /api/v1/farmers/{id}/` | admin, receiving officer | Get one farmer |
| `PATCH /api/v1/farmers/{id}/` | admin | Update a farmer's details |
| `POST /api/v1/farmers/{id}/deactivate/` | admin | Deactivate a farmer (farmers are never deleted) |

Phone numbers must be Nigerian mobile numbers (`08031234567`, `2348031234567`
or `+2348031234567`) and are stored as `+2348031234567`. `?search=` matches
names, the farmer code, or the stored phone number (for example `8031234567`).

## Crops

| Endpoint | Who | Purpose |
|---|---|---|
| `GET /api/v1/crops/` | admin, receiving officer (active crops only) | List crops (`?search=`, `?category=`, `?is_active=`) |
| `POST /api/v1/crops/` | admin | Register a crop (`name`, `category`, `description`, `default_unit`) |
| `GET /api/v1/crops/{id}/` | admin, receiving officer | Get one crop |
| `PATCH /api/v1/crops/{id}/` | admin | Update a crop |
| `POST /api/v1/crops/{id}/deactivate/` | admin | Deactivate a crop; inactive crops cannot be used for new deliveries |

Crop names are unique regardless of case. All quantities are in kilograms
(`KG`).

## Deliveries

A delivery is addressed by its reference, for example
`/api/v1/deliveries/DEL-2026-00001/`.

| Endpoint | Who | Purpose |
|---|---|---|
| `GET /api/v1/deliveries/` | all roles (see visibility) | List deliveries (`?search=<reference>`, `?farmer=`, `?crop=`, `?status=`, `?received_by=`, `?delivery_date=`, `?delivery_date_after=`, `?delivery_date_before=`) |
| `POST /api/v1/deliveries/` | receiving officer | Register a delivery (`farmer`, `crop`, `estimated_quantity`, `delivery_location`, optional `delivery_date`, `unit`, `remarks`) |
| `GET /api/v1/deliveries/{reference}/` | all roles (see visibility) | Get one delivery |
| `GET /api/v1/deliveries/{reference}/timeline/` | all roles (see visibility) | The delivery's status history |
| `GET /api/v1/farmers/{id}/deliveries/` | admin | A farmer's delivery history |
| `POST /api/v1/deliveries/{reference}/weighing/` | receiving officer | Record the weighing (`gross_weight`, `tare_weight`, optional `net_weight`, `weighing_date`, `remarks`) |
| `GET /api/v1/deliveries/{reference}/weighing/` | all roles (see visibility) | Get the weighing record |
| `GET /api/v1/quality-assessments/pending/` | quality inspector, admin | Deliveries awaiting inspection, oldest first |
| `POST /api/v1/deliveries/{reference}/quality-assessment/` | quality inspector | Record the assessment (`moisture_content`, `foreign_matter_percentage`, `damaged_produce_percentage`, `quality_grade`, `assessment_result`, `remarks`) |
| `GET /api/v1/deliveries/{reference}/quality-assessment/` | all roles (see visibility) | Get the assessment |
| `POST /api/v1/deliveries/{reference}/return/` | admin, receiving officer | Mark a rejected delivery as returned to the farmer (optional `remarks`) |
| `POST /api/v1/deliveries/{reference}/warehouse-intake/` | admin, receiving officer | Store an accepted delivery (`warehouse`, `quantity_stored`, optional `storage_date`, `remarks`) |
| `GET /api/v1/deliveries/{reference}/warehouse-intake/` | all roles (see visibility) | Get the warehouse intake |

Visibility: admins see every delivery; receiving officers see the deliveries
they registered plus accepted deliveries; quality inspectors see deliveries
awaiting inspection and the deliveries they assessed. Other deliveries return
404.

### Delivery statuses

```
REGISTERED -> WEIGHED -> AWAITING_INSPECTION -> ACCEPTED -> STORED
                                            \-> REJECTED -> RETURNED
```

Weighing: the server calculates `net_weight = gross_weight - tare_weight`. Gross
must be greater than zero, tare cannot be negative and must be less than gross;
a submitted `net_weight` that does not match is rejected. Each delivery has one
weighing record, which cannot be changed. Recording it moves the delivery to
`AWAITING_INSPECTION`.

Quality assessment: percentages must be between 0 and 100; grades are
`GRADE_A`, `GRADE_B`, `GRADE_C` and `REJECTED`; results are `PASSED` and
`FAILED` (a `REJECTED` grade must be `FAILED`). The inspector decides the
result; the system does not apply automatic thresholds. `PASSED` moves the
delivery to `ACCEPTED`, `FAILED` to `REJECTED`. A delivery is assessed once,
and only after it has been weighed.

The status cannot be set directly. It changes only when the matching workflow
operation succeeds, and every change is recorded in the timeline.

## Warehouses

| Endpoint | Who | Purpose |
|---|---|---|
| `GET /api/v1/warehouses/` | admin, receiving officer (active warehouses only) | List warehouses (`?search=`, `?is_active=`) |
| `POST /api/v1/warehouses/` | admin | Register a warehouse (`name`, `location`, `description`) |
| `GET /api/v1/warehouses/{id}/` | admin, receiving officer | Get one warehouse |
| `PATCH /api/v1/warehouses/{id}/` | admin | Update a warehouse |
| `POST /api/v1/warehouses/{id}/deactivate/` | admin | Deactivate a warehouse; inactive warehouses cannot receive stock |
| `GET /api/v1/warehouses/{id}/intakes/` | admin | Deliveries stored in the warehouse (intake history) |
| `GET /api/v1/warehouses/{id}/inventory/` | admin | Quantity stored in the warehouse, grouped by crop (`?crop=<id>`) |

Only `ACCEPTED` deliveries can be stored, once, in an active warehouse, and the
quantity stored cannot exceed the delivery's net weight. Storing moves the
delivery to `STORED`. Rejected and returned deliveries can never be stored.
Inventory is calculated from intake records, so only stored deliveries count.

## Farmer payments (administrators only)

WeighIn records what is owed to farmers. It does not move money: marking a
payment as paid records that the farmer was paid outside the system.

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/payments/` | List payments (`?status=PENDING` for outstanding payments, `?status=PAID`, `?farmer=`, `?payment_date_after=`, `?payment_date_before=`, `?search=<payment or delivery reference>`) |
| `POST /api/v1/payments/` | Create a payment record (`delivery` reference, `price_per_unit` in Naira per kg, optional `remarks`) |
| `GET /api/v1/payments/{reference}/` | Get one payment, for example `/api/v1/payments/PAY-2026-00001/` |
| `POST /api/v1/payments/{reference}/mark-paid/` | Record that a pending payment was paid; sets today's `payment_date` |
| `GET /api/v1/payments/summary/` | Outstanding (pending) and completed (paid) counts and amounts; accepts the list filters |
| `GET /api/v1/farmers/{id}/payments/` | A farmer's payment history |

Payments can only be created for `ACCEPTED` or `STORED` deliveries, once per
delivery. The accepted quantity is the delivery's net weight and the total is
`accepted_quantity x price_per_unit`, both calculated by the server.

## Dashboard (administrators only)

`GET /api/v1/dashboard/overview/` returns, optionally for deliveries dated
between `?date_from=YYYY-MM-DD` and `?date_to=YYYY-MM-DD`:

- `totals`: farmers, deliveries, deliveries awaiting inspection, accepted
  (assessment passed), rejected (assessment failed) and stored deliveries;
  quantities received (net weight), accepted and stored; pending and completed
  payments with their amounts
- `by_crop`: deliveries and quantities per crop
- `by_status`: the number of deliveries in each status
- `top_farmers`: the 10 farmers with the highest delivered net weight
- `inventory`: current stock per crop across all warehouses (not date-limited)

## Reports (administrators only)

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/reports/deliveries/` | Delivery report: reference, farmer, crop, date, net weight, assessment result, status, warehouse and payment status (`?date_from=`, `?date_to=`, `?farmer=`, `?crop=`, `?status=`) |
| `GET /api/v1/reports/deliveries/export/` | The same report as a CSV download (`delivery-report.csv`), all matching rows |
| `GET /api/v1/reports/payments/` | Payments matching the payment filters, with pending and paid totals in `summary` |
| `GET /api/v1/reports/inventory/` | Stock per warehouse and crop (`?warehouse=<id>`, `?crop=<id>`) |

## Running tests

```bash
pytest
```

## Coming in later features

- Sample accounts for each user role
- A walkthrough of the complete delivery workflow
