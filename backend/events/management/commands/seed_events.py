"""Seed future Gujarat events idempotently."""

from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone

from events.models import Event


def _gujarat_seed_catalog():
    now = timezone.now().replace(minute=0, second=0, microsecond=0)
    return [
        {
            "code": "AMD-GARBA-27",
            "name": "Sabarmati Navratri Utsav",
            "venue": "GMDC Ground, Ahmedabad",
            "category": "concert",
            "start_time": now + timedelta(days=14, hours=13),
            "ticket_price": Decimal("799.00"),
            "seats_available": 250,
        },
        {
            "code": "GIFT-TECH-27",
            "name": "Gujarat Cloud & AI Summit",
            "venue": "GIFT City Convention Centre, Gandhinagar",
            "category": "conference",
            "start_time": now + timedelta(days=21, hours=4),
            "ticket_price": Decimal("1499.00"),
            "seats_available": 180,
        },
        {
            "code": "SURAT-CRIC-27",
            "name": "Tapi Premier T20 Clash",
            "venue": "Lalabhai Contractor Stadium, Surat",
            "category": "sports",
            "start_time": now + timedelta(days=28, hours=12),
            "ticket_price": Decimal("999.00"),
            "seats_available": 320,
        },
        {
            "code": "VAD-DRAMA-27",
            "name": "Baroda Classical Theatre Night",
            "venue": "Sayaji Nagar Gruh, Vadodara",
            "category": "theatre",
            "start_time": now + timedelta(days=35, hours=13),
            "ticket_price": Decimal("599.00"),
            "seats_available": 140,
        },
        {
            "code": "RAJ-MARA-27",
            "name": "Saurashtra Heritage Half Marathon",
            "venue": "Race Course Ground, Rajkot",
            "category": "sports",
            "start_time": now + timedelta(days=42, hours=1),
            "ticket_price": Decimal("450.00"),
            "seats_available": 400,
        },
        {
            "code": "AMD-INDIE-27",
            "name": "Kankaria Sunset Indie Live",
            "venue": "Kankaria Lakefront Arena, Ahmedabad",
            "category": "concert",
            "start_time": now + timedelta(days=49, hours=12),
            "ticket_price": Decimal("649.00"),
            "seats_available": 200,
        },
    ]


class Command(BaseCommand):
    help = "Idempotently seed upcoming Gujarat events into the database."

    def handle(self, *args, **options):
        created_count = 0
        for item in _gujarat_seed_catalog():
            _, created = Event.objects.get_or_create(
                code=item["code"],
                defaults=item,
            )
            if created:
                created_count += 1
        self.stdout.write(
            self.style.SUCCESS(f"Seeded {created_count} new Gujarat event(s).")
        )
