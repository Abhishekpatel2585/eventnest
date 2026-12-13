"""Admin registration for EventNest events."""

from django.contrib import admin

from .models import Event


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "venue", "category", "start_time", "ticket_price", "seats_available")
    list_filter = ("category",)
    search_fields = ("code", "name", "venue")
