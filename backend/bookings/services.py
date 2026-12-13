"""Transactional domain services using row-level locks for booking integrity."""

from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from events.models import Event

from .models import Booking


def book_tickets(*, user, event_id: int, tickets: int) -> Booking:
    """Atomically reserve tickets for an upcoming event with a row-level lock."""
    with transaction.atomic():
        event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
        if event.start_time <= timezone.now():
            raise ValidationError({"detail": "Past or already-started events cannot be booked."})
        if tickets > event.seats_available:
            raise ValidationError(
                {"detail": f"Only {event.seats_available} seat(s) available for this event."}
            )

        event.seats_available -= tickets
        event.save(update_fields=["seats_available", "updated_at"])

        unit_price = event.ticket_price
        total_price = (unit_price * Decimal(tickets)).quantize(Decimal("0.01"))
        return Booking.objects.create(
            user=user,
            event=event,
            tickets=tickets,
            unit_price=unit_price,
            total_price=total_price,
            status=Booking.Status.CONFIRMED,
        )


def cancel_booking(*, user, booking_id: int) -> Booking:
    """Atomically cancel an eligible booking and restore its seats exactly once."""
    with transaction.atomic():
        booking = get_object_or_404(
            Booking.objects.select_for_update().select_related("event"),
            pk=booking_id,
        )
        if booking.user_id != user.id:
            raise PermissionDenied("You may only cancel your own bookings.")

        # Lock the parent event row consistently before mutating seats
        event = Event.objects.select_for_update().get(pk=booking.event_id)

        if booking.status == Booking.Status.CANCELLED:
            raise ValidationError({"detail": "Booking has already been cancelled."})
        if event.start_time <= timezone.now():
            raise ValidationError({"detail": "Bookings cannot be cancelled after the event starts."})

        booking.status = Booking.Status.CANCELLED
        booking.save(update_fields=["status"])

        event.seats_available += booking.tickets
        event.save(update_fields=["seats_available", "updated_at"])
        booking.event = event
        return booking


def add_event_seats(*, event_id: int, seats: int) -> Event:
    """Atomically increment available seats on an event."""
    with transaction.atomic():
        event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
        event.seats_available += seats
        event.save(update_fields=["seats_available", "updated_at"])
        return event
