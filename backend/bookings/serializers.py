"""Serializers and strict positive-integer validators for bookings and seat additions."""

from rest_framework import serializers

from events.models import Event

from .models import Booking


def _validate_strict_positive_int(raw_value, field_name: str) -> int:
    if isinstance(raw_value, bool) or not isinstance(raw_value, int):
        raise serializers.ValidationError(f"{field_name} must be a positive whole number.")
    if raw_value < 1:
        raise serializers.ValidationError(f"{field_name} must be at least 1.")
    return raw_value


class BookTicketsInputSerializer(serializers.Serializer):
    """Validates {"tickets": N} strictly as a positive integer (no bool/float)."""

    tickets = serializers.JSONField()

    def validate_tickets(self, value) -> int:
        return _validate_strict_positive_int(value, "tickets")


class AddSeatsInputSerializer(serializers.Serializer):
    """Validates {"seats": N} strictly as a positive integer (no bool/float)."""

    seats = serializers.JSONField()

    def validate_seats(self, value) -> int:
        return _validate_strict_positive_int(value, "seats")


class BookingEventSummarySerializer(serializers.ModelSerializer):
    """Compact event metadata embedded in booking responses."""

    class Meta:
        model = Event
        fields = ("id", "code", "name", "venue", "category", "start_time")


class BookingSerializer(serializers.ModelSerializer):
    """Read-only booking representation including price snapshot and event details."""

    event = BookingEventSummarySerializer(read_only=True)

    class Meta:
        model = Booking
        fields = (
            "id",
            "event",
            "tickets",
            "unit_price",
            "total_price",
            "booked_at",
            "status",
        )
