# AGENTS.md

Instructions for AI coding agents working in this project.

AI tools must not add AI attribution to commits or pull requests, including AI
`Co-Authored-By` trailers or generated-by signatures. Preserve genuine human
attribution.

## What this is

**WeighIn** - Agricultural Produce Delivery and Quality Assessment Management
System (MVP). A monorepo with a REST API in `backend/` and a staff web app in
`frontend/` that let an agro-processing company's staff register farmers, record
produce deliveries, weigh them, run quality inspections, store accepted produce
in warehouses, return rejected produce, and track payments owed to farmers.
Three staff roles: admin, receiving officer, quality inspector.

Backend stack: Python 3.13, Django 6.1, Django REST Framework, SimpleJWT,
drf-spectacular (Swagger UI at `/api/docs/`), django-environ. SQLite for all
development; PostgreSQL only when deploying.

Frontend stack: React + TypeScript built with Vite, Tailwind CSS, shadcn/ui,
React Router, TanStack Query, Sonner, Lucide, Vitest. It talks to the API only
through `frontend/src/api/client.ts`; the API stays the authority for every
business rule.

## How to write code here

- Keep it simple and straightforward: KISS, DRY and SOLID, applied
  pragmatically. Readable, obvious code beats fancy or clever code.
- Business operations live in plain service functions (`services.py`); views
  stay thin; serializers validate and shape data.
- Delivery status changes only through workflow operations, never by editing
  the status field.
- The frontend holds no business rules: it may hide actions and validate early,
  but the API's answer is final.
- No Celery, Redis, Docker, microservices or external integrations. Do not
  invent requirements beyond the spec.

## Proportional engineering

Build for established requirements, not hypothetical scale, threats, or future
flexibility. Reuse existing code, the standard library, native platform features,
and installed dependencies before adding machinery.

- Unknown scale or extensibility defaults to the smaller reversible design. Do
  not infer enterprise, multi-tenant, hostile-user, or compliance requirements.
- Derive trust and data-integrity boundaries from actual reachability: untrusted
  input, auth/session/ownership, shared persisted data, destructive operations,
  payments, secrets, and sensitive data.
- Ask only when an unknown materially changes behavior, architecture, persisted
  data, interoperability, a real security boundary, or cost. Otherwise choose the
  simplest repository-native implementation.
- Add an abstraction, dependency, service, configuration surface, compatibility
  layer, or security mechanism only for a current requirement.
- Simplicity never removes real trust-boundary validation, data-loss prevention,
  accessibility, explicit security requirements, configured tests, or project rules.

## Commands

### Backend (from `backend/`)

Run these with the virtual environment active. The virtual environment is at the
repo root (`..\.venv\Scripts\Activate.ps1` in PowerShell,
`source ../.venv/Scripts/activate` in Git Bash, from `backend/`).

- Install dependencies: `pip install -r requirements.txt`
- Environment: copy `backend/.env.example` to `backend/.env` and set `SECRET_KEY` (see README)
- Dev server: `python manage.py runserver` (http://127.0.0.1:8000, Swagger UI at `/api/docs/`)
- System check: `python manage.py check`
- Create migrations: `python manage.py makemigrations`
- Apply migrations: `python manage.py migrate`
- Admin user: `python manage.py createsuperuser`
- Test: `pytest`
- Write the API schema for the frontend: `python manage.py spectacular --file ../frontend/openapi.yaml --validate`

The backend has no build step, and no lint, format, or typecheck tool.

### Frontend (from `frontend/`)

Needs Node 22+. The dev server proxies `/api` to the backend on port 8000, so run
both dev servers together.

- Install dependencies: `npm install`
- Dev server: `npm run dev` (http://localhost:5173)
- Test: `npm test`
- Lint: `npm run lint`
- Build (typecheck + bundle): `npm run build`
- Regenerate API types after the schema changes: `npm run gen:api`

### Test gate

`pytest` and `npm test` are the test gate: logic-bearing changes ship with passing
tests, and both suites must be green (plus `npm run lint` and `npm run build` for
frontend changes) before a step is approved or work is committed.

## Commits

- Ask before committing
- Use conventional commit messages (feat:, fix:, chore:, etc.)
- Keep commits focused (one feature/fix per commit)

## When Stuck

- If something isn't working after 2-3 attempts, stop and explain the issue
- Don't keep trying random fixes
- Ask for clarification if requirements are unclear

## Code Changes

- Make minimal changes to accomplish the task
- Don't refactor unrelated code unless asked
- Don't add "nice to have" features
- Preserve existing patterns in the codebase
- Never commit secrets; read them from the environment
