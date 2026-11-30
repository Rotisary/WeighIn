"""Create demo accounts and reference data for local development.

Run with: python manage.py seed_demo
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from accounts.models import User
from agriculture.models import Crop
from farmers.models import Farmer
from farmers.services import register_farmer
from warehouse.models import Warehouse

# Development-only credentials, documented in the README.
SAMPLE_ACCOUNTS = [
    ("admin@example.com", "WeighIn-Admin-2026", User.Role.ADMIN, "Ada", "Admin"),
    ("receiver@example.com", "WeighIn-Receiver-2026", User.Role.RECEIVING_OFFICER, "Ngozi", "Eze"),
    ("inspector@example.com", "WeighIn-Inspector-2026", User.Role.QUALITY_INSPECTOR, "Musa", "Ibrahim"),
]

CROPS = [
    ("Maize", "Cereal"),
    ("Rice", "Cereal"),
    ("Soybeans", "Legume"),
    ("Cassava", "Tuber"),
    ("Sorghum", "Cereal"),
    ("Millet", "Cereal"),
]

FARMERS = [
    ("John", "Okafor", "+2348031234567", Farmer.Gender.MALE, "Kaduna", "Zaria", "Samaru community"),
    ("Aisha", "Bello", "+2349011112222", Farmer.Gender.FEMALE, "Kano", "Dala", "Dala ward"),
    ("Chinedu", "Obi", "+2347065554444", Farmer.Gender.MALE, "Enugu", "Nsukka", "Ihe community"),
]


class Command(BaseCommand):
    help = "Create sample accounts (one per role), crops, a warehouse and farmers for development."

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_demo is for development only; it requires DEBUG=True.")

        for email, password, role, first_name, last_name in SAMPLE_ACCOUNTS:
            if User.objects.filter(email=email).exists():
                self.report("Found", f"user {email}")
                continue
            if role == User.Role.ADMIN:
                User.objects.create_superuser(
                    email, password, first_name=first_name, last_name=last_name
                )
            else:
                User.objects.create_user(
                    email, password, role=role, first_name=first_name, last_name=last_name
                )
            self.report("Created", f"user {email} ({role})")

        for name, category in CROPS:
            # Crop names are unique ignoring case, so match the same way.
            if Crop.objects.filter(name__iexact=name).exists():
                self.report("Found", f"crop {name}")
            else:
                Crop.objects.create(name=name, category=category)
                self.report("Created", f"crop {name}")

        # Warehouse names are not unique, so several may already match.
        if Warehouse.objects.filter(name="Main Maize Warehouse").exists():
            self.report("Found", "warehouse Main Maize Warehouse")
        else:
            Warehouse.objects.create(name="Main Maize Warehouse", location="Zaria, Kaduna")
            self.report("Created", "warehouse Main Maize Warehouse")

        for first_name, last_name, phone, gender, state, lga, address in FARMERS:
            farmer = Farmer.objects.filter(phone_number=phone).first()
            if farmer is None:
                farmer = register_farmer(
                    first_name=first_name,
                    last_name=last_name,
                    phone_number=phone,
                    gender=gender,
                    state=state,
                    lga=lga,
                    address=address,
                )
                self.report("Created", f"farmer {farmer}")
            else:
                self.report("Found", f"farmer {farmer}")

    def report(self, outcome, what):
        self.stdout.write(f"{outcome} {what}")
