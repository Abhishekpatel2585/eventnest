"""Booking and seat-management API views."""

from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from events.serializers import EventSerializer
from users.permissions import IsAdminRole

from .models import Booking
from .serializers import (
    AddSeatsInputSerializer,
    BookingSerializer,
    BookTicketsInputSerializer,
)
from .services import add_event_seats, book_tickets, cancel_booking


class BookEventView(APIView):
    """POST /api/events/:id/book — book tickets atomically for the current user."""

    permission_classes = [IsAuthenticated]

    def post(self, request, event_id: int):
        serializer = BookTicketsInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        booking = book_tickets(
            user=request.user,
            event_id=event_id,
            tickets=serializer.validated_data["tickets"],
        )
        return Response(BookingSerializer(booking).data, status=status.HTTP_201_CREATED)


class AddSeatsView(APIView):
    """POST /api/events/:id/add-seats — increment available seats (admin only)."""

    permission_classes = [IsAdminRole]

    def post(self, request, event_id: int):
        serializer = AddSeatsInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event = add_event_seats(
            event_id=event_id,
            seats=serializer.validated_data["seats"],
        )
        return Response(EventSerializer(event).data, status=status.HTTP_200_OK)


class MyBookingsView(APIView):
    """GET /api/bookings/me — return the authenticated user's booking history."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        bookings = (
            Booking.objects.filter(user=request.user)
            .select_related("event")
            .order_by("-booked_at", "-id")
        )
        return Response(BookingSerializer(bookings, many=True).data)


class CancelBookingView(APIView):
    """POST /api/bookings/:id/cancel — cancel an owner's upcoming booking once."""

    permission_classes = [IsAuthenticated]

    def post(self, request, booking_id: int):
        booking = cancel_booking(user=request.user, booking_id=booking_id)
        return Response(BookingSerializer(booking).data, status=status.HTTP_200_OK)
