"""Red-Green TDD tests for idempotent Gujarat upcoming event seeding."""

import pytest
from django.core.management import call_command
from django.utils import timezone

from events.models import Event


@pytest.mark.django_db
def test_seed_events_creates_future_gujarat_events_idempotently():
    call_command("seed_events")
    count_first = Event.objects.filter(start_time__gt=timezone.now()).count()
    assert count_first >= 5

    # Re-running does not duplicate records
    call_command("seed_events")
    assert Event.objects.filter(start_time__gt=timezone.now()).count() == count_first
