# WeighIn

Agricultural Produce Delivery and Quality Assessment Management System.

WeighIn digitises how an agro-processing company receives produce from
smallholder farmers: registering farmers and deliveries, weighing produce,
recording quality inspections, storing accepted produce in warehouses, returning
rejected produce, and tracking the payments owed to farmers. Staff use it
through three roles: administrator, receiving officer and quality inspector.

It is a monorepo: a Django REST API in `backend/` and a React staff web app in
`frontend/`. The web app is being built feature by feature; the API is complete.

## Tech stack

- Python 3.13
- Django 6.1 and Django REST Framework
- SimpleJWT for token authentication
- drf-spectacular for OpenAPI / Swagger documentation
- django-environ for configuration
- django-filter for list filtering
- SQLite for development (PostgreSQL when deployed)
- pytest and pytest-django for tests
- Frontend: React and TypeScript with Vite, Tailwind CSS, shadcn/ui, React
  Router, TanStack Query and Vitest (see [Frontend](#frontend))

## Repository layout

- `backend/` - the Django REST API (the setup and API sections below run from here)
- `frontend/` - the React staff web app (see [Frontend](#frontend))

## Setup

1. From the repository root, create and activate a virtual environment, then
   move into the backend folder:

   ```bash
   python -m venv .venv
   # PowerShell
   .venv\Scripts\Activate.ps1
   # Git Bash / macOS / Linux
   source .venv/Scripts/activate   # or .venv/bin/activate

   cd backend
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

4. Set up the database (SQLite, `backend/db.sqlite3`) and create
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

## Database and migrations

Development uses SQLite: `backend/db.sqlite3`, created by the first
migration. PostgreSQL is used only when the project is deployed: set
`DATABASE_URL` (for example `postgres://user:password@host:5432/weighin`). The
PostgreSQL driver is already in `requirements.txt`, and no code changes are
needed.

```bash
python manage.py migrate          # create or update the database tables
python manage.py makemigrations   # after changing a model, create its migration
python manage.py createsuperuser  # an ADMIN account of your own
```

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
| `GET /api/v1/farmers/{id}/summary/` | admin | Delivery count, net weight supplied and accepted, and pending and paid payment totals |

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

Every delivery object includes `net_weight`, which is `null` until the delivery
is weighed.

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
- `by_date`: deliveries and net weight received per delivery date (only dates
  with deliveries), oldest first, for the deliveries-over-time chart
- `by_status`: the number of deliveries in each status
- `top_farmers`: the 10 farmers with the highest delivered net weight
- `inventory`: current stock per crop across all warehouses (not date-limited)

`GET /api/v1/dashboard/activity/` is the recent-activity feed: delivery status
changes, newest first and paginated, each with the delivery reference, the
previous and new status, who made the change and when.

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

The suite covers authentication, role permissions, every workflow rule, the
calculations (net weight, inventory, payment totals) and the specification's
acceptance scenarios A to F (`backend/tests/test_acceptance.py`).

## Frontend

The staff web app lives in `frontend/`. It needs Node 22 or newer.

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

Run the backend dev server (`python manage.py runserver`, port 8000) at the same
time: the Vite dev server forwards every `/api` request to it, so the browser
only talks to one origin and no CORS setup is needed in development.

Sign in at http://localhost:5173/login with a staff account, for example one of
the [sample accounts](#sample-accounts) created by `python manage.py seed_demo`.
The sidebar shows only the pages your role can use, and Settings lets you change
your password. Every role lands on its Dashboard: administrators see the totals,
charts (deliveries over time, status distribution, quantity by crop) for a
chosen period, recent deliveries and recent activity; receiving officers and
quality inspectors see counts and recent rows from their own work queues.
Administrators also get Reports: the delivery report (date range, farmer, crop
and status filters, with "Export CSV" for every matching row), the payment
report with its outstanding and completed totals, and the inventory report.
The app is built for desktop first and stays usable on tablets and phones: below
1024 px wide the sidebar opens from the menu button, and wide tables scroll
inside their card. Under Procurement, administrators register, edit and deactivate
farmers and crop types (a farmer's page also shows their totals and delivery and
payment history); receiving officers can look up active farmers and crops.
Deliveries lists what each role may see; receiving officers register deliveries
there, and every delivery page shows its processing timeline with the
delivery, weighing, quality assessment, warehouse and (for administrators)
payment details. Under Quality Control, receiving officers weigh their
registered deliveries (with a live net-weight preview) and quality inspectors
assess weighed deliveries after a confirmation; administrators and receiving
officers return rejected deliveries from the delivery page. Administrators and
receiving officers store accepted deliveries with "Record warehouse intake" (the
quantity cannot exceed the net weight). Under Warehouse, administrators manage
warehouses (each shows its inventory by crop and intake history) and see
Inventory, the stored quantity per crop and warehouse. Under Finance,
administrators see Farmer Payments with outstanding and completed totals, create
a payment record for an accepted or stored delivery (the server calculates the
total from the price per kg) and mark it paid after a confirmation; WeighIn
records payments and never moves money. Under System, administrators manage
staff accounts in User Management: add a user with a role and initial password,
edit names, email and role, and deactivate accounts (never their own; accounts
are never deleted). Signing in keeps you signed in across reloads until you log out or
the refresh token expires (`JWT_REFRESH_DAYS`).

```bash
npm test           # Vitest unit and component tests
npm run lint       # oxlint
npm run build      # TypeScript check and production bundle in frontend/dist/
```

The TypeScript types for the API are generated from the backend's OpenAPI schema.
After an API change, regenerate both files and commit them:

```bash
cd backend
python manage.py spectacular --file ../frontend/openapi.yaml --validate
cd ../frontend
npm run gen:api    # writes src/api/schema.d.ts
```

## Sample accounts

For local development, load sample data after migrating:

```bash
python manage.py seed_demo
```

It creates one account per role, the six example crops (Maize, Rice, Soybeans,
Cassava, Sorghum, Millet), "Main Maize Warehouse" and three farmers. Running it
again creates nothing new and never changes existing passwords. It refuses to
run unless `DEBUG=True`, so these passwords never reach a deployed database.

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@example.com` | `WeighIn-Admin-2026` |
| Receiving officer | `receiver@example.com` | `WeighIn-Receiver-2026` |
| Quality inspector | `inspector@example.com` | `WeighIn-Inspector-2026` |

The administrator is also a Django superuser, so http://127.0.0.1:8000/admin/
works with the same login.

## Testing the complete delivery workflow

With the server running (`python manage.py runserver`) and sample data loaded,
open http://127.0.0.1:8000/api/docs/. For each step, log in as the named user
with `POST /api/v1/auth/login/`, click **Authorize**, paste the `access` token,
then make the call. Ids below assume freshly seeded data; check them with
`GET /api/v1/farmers/`, `GET /api/v1/crops/` and `GET /api/v1/warehouses/`.

**Accepted delivery**

1. Receiving officer: `POST /api/v1/deliveries/` with
   `{"farmer": 1, "crop": 1, "estimated_quantity": "4500", "delivery_location": "Zaria collection centre"}`.
   Note the `delivery_reference` (for example `DEL-2026-00001`); the status is
   `REGISTERED`.
2. Receiving officer: `POST /api/v1/deliveries/DEL-2026-00001/weighing/` with
   `{"gross_weight": "6000", "tare_weight": "1500"}`. The net weight is
   `4500.00` and the status becomes `AWAITING_INSPECTION`.
3. Quality inspector: `GET /api/v1/quality-assessments/pending/` lists the
   delivery. Then `POST /api/v1/deliveries/DEL-2026-00001/quality-assessment/` with
   `{"moisture_content": "12", "foreign_matter_percentage": "2", "damaged_produce_percentage": "1", "quality_grade": "GRADE_A", "assessment_result": "PASSED"}`.
   The status becomes `ACCEPTED`.
4. Administrator (or receiving officer):
   `POST /api/v1/deliveries/DEL-2026-00001/warehouse-intake/` with
   `{"warehouse": 1, "quantity_stored": "4500"}`. The status becomes `STORED`,
   and `GET /api/v1/warehouses/1/inventory/` shows 4500.00 kg of maize.
5. Administrator: `POST /api/v1/payments/` with
   `{"delivery": "DEL-2026-00001", "price_per_unit": "500"}`. The total is
   `2250000.00` and the status `PENDING`.
6. Administrator: `POST /api/v1/payments/PAY-2026-00001/mark-paid/`. The status
   becomes `PAID` with today's `payment_date`.
7. `GET /api/v1/deliveries/DEL-2026-00001/timeline/` shows every status change,
   and `GET /api/v1/dashboard/overview/` includes the delivery.

**Rejected delivery**

1. Register and weigh a second delivery as in steps 1 and 2.
2. Quality inspector: assess it with `"quality_grade": "REJECTED"` and
   `"assessment_result": "FAILED"`. The status becomes `REJECTED`.
3. Receiving officer: `POST /api/v1/deliveries/<reference>/return/`. The status
   becomes `RETURNED`.
4. Storing it or creating a payment for it now returns 409, and it never
   appears in inventory.

The same flow with `curl`, for step 1:

```bash
TOKEN=$(curl -s -X POST http://127.0.0.1:8000/api/v1/auth/login/   -H "Content-Type: application/json"   -d '{"email": "receiver@example.com", "password": "WeighIn-Receiver-2026"}'   | python -c "import json, sys; print(json.load(sys.stdin)['access'])")

curl -X POST http://127.0.0.1:8000/api/v1/deliveries/   -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json"   -d '{"farmer": 1, "crop": 1, "estimated_quantity": "4500", "delivery_location": "Zaria collection centre"}'
```

## Deployment (Render)

`render.yaml` describes the whole deployment as a Render Blueprint, all on the
free plan:

| Render resource | What it runs |
|---|---|
| `weighin-db` | PostgreSQL database |
| `weighin-api` | The Django API with gunicorn. Each deploy installs dependencies, runs `collectstatic`, applies migrations and runs `ensure_superuser` |
| `weighin` | The built frontend as a static site. It forwards `/api/*` to `weighin-api`, so the browser talks to one origin and no CORS setup is needed |

### First deploy

1. Push the repository to GitHub.
2. In the Render Dashboard choose **New > Blueprint**, pick the repository and
   apply it. Render asks for the first administrator's details (see below),
   then creates the database and both services. It generates `SECRET_KEY` and
   connects `DATABASE_URL` to the database.
3. Check the API's URL on the `weighin-api` page. If it is not
   `https://weighin-api.onrender.com` (Render adds a suffix when the name is
   taken), change the `/api/*` rewrite destination in `render.yaml` to match.
   Then push the change.
4. Open the `weighin` site's URL and sign in as the administrator.

### The first administrator

Free Render services have no shell for `createsuperuser`, so every build runs
`python manage.py ensure_superuser`. If no superuser exists, it creates an
`ADMIN` superuser from these environment variables. If one already exists, it
does nothing, so redeploys never change an existing account or its password.

| Name | Purpose |
|---|---|
| `DJANGO_SUPERUSER_EMAIL` | Sign-in email |
| `DJANGO_SUPERUSER_PASSWORD` | Password; must pass the same password rules as any account |
| `DJANGO_SUPERUSER_FIRST_NAME` | First name |
| `DJANGO_SUPERUSER_LAST_NAME` | Last name |

If no superuser exists and a variable is missing or the password is too weak,
the build fails with a message naming the problem. Set or fix the variable on
the `weighin-api` **Environment** page and redeploy. Once the administrator
exists, you can delete the password variable.

The administrator then creates the other staff accounts from the Users screen.
The Django admin is at `https://<weighin-api URL>/admin/` and Swagger UI is at
`https://<weighin site URL>/api/docs/`.

### Free plan limits

- The API sleeps after 15 minutes without requests. The first request after
  that takes about a minute, so open the site shortly before a demo.
- The free database expires 30 days after it is created. To keep the site
  running, delete `weighin-db` in the Dashboard, then sync the Blueprint again
  to create a new one. Then redeploy `weighin-api`: the build runs the
  migrations and creates the administrator again (set the password variable
  again first if you deleted it). All data is lost.
- The free database holds 1 GB and has no backups.

## Project layout

| Path | Contents |
|---|---|
| `config/` | Settings, root URLs, WSGI/ASGI |
| `common/` | Shared error handler, pagination and reference numbers |
| `accounts/` | Users, roles, JWT authentication, `seed_demo`, `ensure_superuser` |
| `farmers/` | Farmer registry |
| `agriculture/` | Crop catalogue |
| `deliveries/` | Deliveries, status history, weighing, quality assessment, returns |
| `warehouse/` | Warehouses, intake and inventory |
| `payments/` | Farmer payment records |
| `reports/` | Dashboard statistics and reports |
| `tests/` | End-to-end acceptance scenarios |

Business rules live in each app's `services.py`; every error response has the
shape `{"error": {"code": "...", "message": "...", "details": {...}}}`.
