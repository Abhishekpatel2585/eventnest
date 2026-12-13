"""URL routing for all 11 EventNest API endpoints without trailing-slash redirects."""

from django.contrib import admin
from django.urls import path

from bookings.views import (
    AddSeatsView,
    BookEventView,
    CancelBookingView,
    MyBookingsView,
)
from events.views import EventDetailView, EventListCreateView, EventSearchView
from users.views import LoginView, RegisterView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/register", RegisterView.as_view(), name="auth-register"),
    path("api/auth/login", LoginView.as_view(), name="auth-login"),
    path("api/events", EventListCreateView.as_view(), name="event-list-create"),
    path("api/events/search", EventSearchView.as_view(), name="event-search"),
    path("api/events/<int:event_id>", EventDetailView.as_view(), name="event-detail"),
    path("api/events/<int:event_id>/book", BookEventView.as_view(), name="event-book"),
    path("api/events/<int:event_id>/add-seats", AddSeatsView.as_view(), name="event-add-seats"),
    path("api/bookings/me", MyBookingsView.as_view(), name="bookings-me"),
    path("api/bookings/<int:booking_id>/cancel", CancelBookingView.as_view(), name="booking-cancel"),
]
