"""URL routing for EventNest API endpoints (exact paths, no trailing-slash redirects)."""

from django.contrib import admin
from django.urls import path

from events.views import EventDetailView, EventListCreateView, EventSearchView
from users.views import LoginView, RegisterView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/register", RegisterView.as_view(), name="auth-register"),
    path("api/auth/login", LoginView.as_view(), name="auth-login"),
    path("api/events", EventListCreateView.as_view(), name="event-list-create"),
    path("api/events/search", EventSearchView.as_view(), name="event-search"),
    path("api/events/<int:event_id>", EventDetailView.as_view(), name="event-detail"),
]
