"""Event model with InnoDB constraints for unique code and nonnegative inventory."""

from decimal import Decimal

from django.db import models
from django.db.models import Q


class Event(models.Model):
    """Represents a bookable event with UTC start time and Decimal ticket price."""

    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=200)
    venue = models.CharField(max_length=200)
    category = models.CharField(max_length=50, db_index=True)
    start_time = models.DateTimeField(db_index=True)
    ticket_price = models.DecimalField(max_digits=10, decimal_places=2)
    seats_available = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["start_time", "id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(ticket_price__gte=Decimal("0.00")),
                name="event_ticket_price_nonnegative",
            ),
            models.CheckConstraint(
                condition=Q(seats_available__gte=0),
                name="event_seats_available_nonnegative",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.code} — {self.name}"
