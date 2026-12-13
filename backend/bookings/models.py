"""Booking model storing immutable price snapshots and cancellation state."""

from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Q


class Booking(models.Model):
    """Represents a ticket reservation bound to a user and event price snapshot."""

    class Status(models.TextChoices):
        CONFIRMED = "confirmed", "Confirmed"
        CANCELLED = "cancelled", "Cancelled"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="bookings",
    )
    event = models.ForeignKey(
        "events.Event",
        on_delete=models.PROTECT,
        related_name="bookings",
    )
    tickets = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    total_price = models.DecimalField(max_digits=12, decimal_places=2)
    booked_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(
        max_length=12,
        choices=Status.choices,
        default=Status.CONFIRMED,
        db_index=True,
    )

    class Meta:
        ordering = ["-booked_at", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(tickets__gte=1),
                name="booking_tickets_positive",
            ),
            models.CheckConstraint(
                condition=Q(unit_price__gte=Decimal("0.00")),
                name="booking_unit_price_nonnegative",
            ),
            models.CheckConstraint(
                condition=Q(total_price__gte=Decimal("0.00")),
                name="booking_total_price_nonnegative",
            ),
        ]

    def __str__(self) -> str:
        return f"Booking #{self.id} ({self.user_id} -> {self.event_id}, {self.tickets})"
