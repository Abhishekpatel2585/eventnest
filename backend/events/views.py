"""Event CRUD, upcoming listing, and filtered search views."""

from datetime import datetime, time, timezone as dt_timezone
from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from users.permissions import IsAdminRole

from .models import Event
from .serializers import EventSerializer


def _parse_bound_datetime(raw: str, is_end: bool) -> datetime:
    dt = parse_datetime(raw)
    if dt is not None:
        return timezone.make_aware(dt, dt_timezone.utc) if timezone.is_naive(dt) else dt
    d = parse_date(raw)
    if d is not None:
        boundary = time.max if is_end else time.min
        return datetime.combine(d, boundary, tzinfo=dt_timezone.utc)
    raise ValueError(f"Invalid date format: '{raw}'. Use YYYY-MM-DD or ISO-8601.")


class EventListCreateView(APIView):
    """GET upcoming events (authenticated) or POST create event (admin)."""

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAdminRole()]
        return [IsAuthenticated()]

    def get(self, request):
        events = Event.objects.filter(start_time__gt=timezone.now()).order_by("start_time", "id")
        return Response(EventSerializer(events, many=True).data)

    def post(self, request):
        serializer = EventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event = serializer.save()
        return Response(EventSerializer(event).data, status=status.HTTP_201_CREATED)


class EventSearchView(APIView):
    """GET filtered upcoming events by name, venue, category, date range, and price range."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Event.objects.filter(start_time__gt=timezone.now())
        params = request.query_params

        if name := params.get("name", "").strip():
            qs = qs.filter(name__icontains=name)
        if venue := params.get("venue", "").strip():
            qs = qs.filter(venue__icontains=venue)
        if category := params.get("category", "").strip():
            qs = qs.filter(category__iexact=category)

        start_dt = end_dt = None
        if start_raw := params.get("start_date", "").strip():
            try:
                start_dt = _parse_bound_datetime(start_raw, is_end=False)
            except ValueError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
            qs = qs.filter(start_time__gte=start_dt)

        if end_raw := params.get("end_date", "").strip():
            try:
                end_dt = _parse_bound_datetime(end_raw, is_end=True)
            except ValueError as exc:
                return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
            qs = qs.filter(start_time__lte=end_dt)

        if start_dt and end_dt and start_dt > end_dt:
            return Response(
                {"detail": "start_date cannot be after end_date."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        min_price = max_price = None
        if min_raw := params.get("min_price", "").strip():
            try:
                min_price = Decimal(min_raw)
            except InvalidOperation:
                return Response({"detail": "Invalid min_price."}, status=status.HTTP_400_BAD_REQUEST)
            if min_price < Decimal("0"):
                return Response({"detail": "min_price cannot be negative."}, status=status.HTTP_400_BAD_REQUEST)
            qs = qs.filter(ticket_price__gte=min_price)

        if max_raw := params.get("max_price", "").strip():
            try:
                max_price = Decimal(max_raw)
            except InvalidOperation:
                return Response({"detail": "Invalid max_price."}, status=status.HTTP_400_BAD_REQUEST)
            if max_price < Decimal("0"):
                return Response({"detail": "max_price cannot be negative."}, status=status.HTTP_400_BAD_REQUEST)
            qs = qs.filter(ticket_price__lte=max_price)

        if min_price is not None and max_price is not None and min_price > max_price:
            return Response(
                {"detail": "min_price cannot exceed max_price."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(EventSerializer(qs.order_by("start_time", "id"), many=True).data)


class EventDetailView(APIView):
    """PUT update event or DELETE event (admin only)."""

    permission_classes = [IsAdminRole]

    def put(self, request, event_id: int):
        with transaction.atomic():
            event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
            serializer = EventSerializer(event, data=request.data)
            serializer.is_valid(raise_exception=True)
            updated = serializer.save()
        return Response(EventSerializer(updated).data)

    def delete(self, request, event_id: int):
        with transaction.atomic():
            event = get_object_or_404(Event.objects.select_for_update(), pk=event_id)
            if event.bookings.exists():
                return Response(
                    {"detail": "Cannot delete event with existing bookings."},
                    status=status.HTTP_409_CONFLICT,
                )
            event.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
