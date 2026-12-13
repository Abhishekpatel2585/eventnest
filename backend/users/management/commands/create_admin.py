"""Create or promote an EventNest administrator securely via CLI/environment."""

import getpass
import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

User = get_user_model()


class Command(BaseCommand):
    help = "Create an EventNest admin user using EVENTNEST_ADMIN_PASSWORD or an interactive prompt."

    def add_arguments(self, parser):
        parser.add_argument("--username", required=True, help="Admin username")
        parser.add_argument("--email", required=True, help="Admin unique email")

    def handle(self, *args, **options):
        username = options["username"].strip()
        email = options["email"].strip().lower()
        password = os.environ.get("EVENTNEST_ADMIN_PASSWORD") or getpass.getpass("Admin password: ")
        if not password or len(password) < 8:
            raise CommandError("Password must be at least 8 characters.")

        user, created = User.objects.get_or_create(
            username=username,
            defaults={"email": email, "role": User.Role.ADMIN, "is_staff": True},
        )
        user.email = email
        user.role = User.Role.ADMIN
        user.is_staff = True
        user.set_password(password)
        user.save()

        verb = "Created" if created else "Updated"
        self.stdout.write(self.style.SUCCESS(f"{verb} admin user '{username}'."))
