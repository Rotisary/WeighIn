"""Create the first administrator from environment variables, once.

Run with: python manage.py ensure_superuser

Render's free plan has no shell for `createsuperuser`, so the deploy build runs
this instead. It does nothing when a superuser already exists, so running it on
every deploy never changes an existing account or its password.
"""

import os

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from accounts.models import User

REQUIRED_VARIABLES = [
    "DJANGO_SUPERUSER_EMAIL",
    "DJANGO_SUPERUSER_PASSWORD",
    "DJANGO_SUPERUSER_FIRST_NAME",
    "DJANGO_SUPERUSER_LAST_NAME",
]


class Command(BaseCommand):
    help = "Create a superuser from DJANGO_SUPERUSER_* environment variables if none exists."

    def handle(self, *args, **options):
        if User.objects.filter(is_superuser=True).exists():
            self.stdout.write("A superuser already exists; nothing to do.")
            return

        missing = [name for name in REQUIRED_VARIABLES if not os.environ.get(name)]
        if missing:
            raise CommandError(f"No superuser exists and these are not set: {', '.join(missing)}")

        email = os.environ["DJANGO_SUPERUSER_EMAIL"]
        password = os.environ["DJANGO_SUPERUSER_PASSWORD"]
        first_name = os.environ["DJANGO_SUPERUSER_FIRST_NAME"]
        last_name = os.environ["DJANGO_SUPERUSER_LAST_NAME"]

        candidate = User(email=email, first_name=first_name, last_name=last_name)
        try:
            validate_password(password, user=candidate)
        except ValidationError as error:
            raise CommandError("DJANGO_SUPERUSER_PASSWORD: " + " ".join(error.messages))

        User.objects.create_superuser(email, password, first_name=first_name, last_name=last_name)
        self.stdout.write(f"Created superuser {email}")
