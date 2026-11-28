# AGENTS.md

Instructions for AI coding agents working in this project.

AI tools must not add AI attribution to commits or pull requests, including AI
`Co-Authored-By` trailers or generated-by signatures. Preserve genuine human
attribution.

## What this is

**WeighIn** - a Django REST API backend.

> TODO: one-line description of what WeighIn does and who it is for.

Stack: Python 3.13, Django 6.1, Django REST Framework, SimpleJWT,
drf-spectacular, django-environ, SQLite for local development.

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

Run from the project root with the virtual environment active
(`.venv\Scripts\Activate.ps1` in PowerShell, `source .venv/Scripts/activate` in
Git Bash).

- Install dependencies: `pip install -r requirements.txt`
- Dev server: `python manage.py runserver` (http://127.0.0.1:8000)
- System check: `python manage.py check`
- Create migrations: `python manage.py makemigrations`
- Apply migrations: `python manage.py migrate`
- Admin user: `python manage.py createsuperuser`

There is no build step, and no lint, format, or typecheck tool is configured.

No test command is configured yet, so tests are not a required gate. Adding one
(for example pytest with pytest-django) is an explicit setup task; when it is
added, document it here as `Test`.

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
