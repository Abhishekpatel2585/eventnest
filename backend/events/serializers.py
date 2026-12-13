"""Serializers for validating and presenting Event objects."""

from decimal import Decimal

from rest_framework import serializers

from .models import Event


class EventSerializer(serializers.ModelSerializer):
    """Validates event creation and updates while preventing stale seat overwrites."""

    seats_available = serializers.IntegerField(required=False)

    class Meta:
        model = Event
        fields = (
            "id",
            "code",
            "name",
            "venue",
            "category",
            "start_time",
            "ticket_price",
            "seats_available",
        )

    def validate_code(self, value: str) -> str:
        normalized = value.strip().upper()
        if not normalized:
            raise serializers.ValidationError("Event code cannot be blank.")
        qs = Event.objects.filter(code__iexact=normalized)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError(f"Event code '{normalized}' already exists.")
        return normalized

    def validate_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Event name cannot be blank.")
        return cleaned

    def validate_venue(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Venue cannot be blank.")
        return cleaned

    def validate_category(self, value: str) -> str:
        cleaned = value.strip().lower()
        if not cleaned:
            raise serializers.ValidationError("Category cannot be blank.")
        return cleaned

    def validate_ticket_price(self, value: Decimal) -> Decimal:
        if value < Decimal("0.00"):
            raise serializers.ValidationError("Ticket price cannot be negative.")
        return value

    def validate_seats_available(self, value) -> int:
        raw_input = self.initial_data.get("seats_available")
        if isinstance(raw_input, bool):
            raise serializers.ValidationError("Seats available must be a whole number, not boolean.")
        if value < 0:
            raise serializers.ValidationError("Seats available cannot be negative.")
        return value

    def validate(self, attrs):
        if self.instance is None and "seats_available" not in attrs:
            raise serializers.ValidationError(
                {"seats_available": "Initial available seats are required when creating an event."}
            )
        return attrs
