"""Multi-connection MariaDB/InnoDB concurrency and rollback integrity tests."""

import threading
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from django.db import connections
from django.utils import timezone
from rest_framework.test import APIClient

from bookings.models import Booking
from bookings.services import book_tickets
from events.models import Event

User = get_user_model()


def _run_parallel(fn_a, fn_b):
    barrier = threading.Barrier(2)
    results = [None, None]
    errors = [None, None]

    def worker(idx, fn):
        connections.close_all()
        try:
            barrier.wait(timeout=10)
            results[idx] = fn()
        except Exception as exc:  # noqa: BLE001
            errors[idx] = exc
        finally:
            connections.close_all()

    t1 = threading.Thread(target=worker, args=(0, fn_a))
    t2 = threading.Thread(target=worker, args=(1, fn_b))
    t1.start()
    t2.start()
    t1.join(timeout=20)
    t2.join(timeout=20)
    assert errors == [None, None], f"Worker errors: {errors}"
    return results[0], results[1]


@pytest.mark.concurrency
@pytest.mark.django_db(transaction=True)
class TestConcurrentBookingAndSeatIntegrity:
    def setup_method(self):
        self.admin = User.objects.create_user(
            username="conc_admin",
            email="conc_admin@example.com",
            password="Password123!",
            role="admin",
        )
        self.user_a = User.objects.create_user(
            username="conc_a",
            email="conc_a@example.com",
            password="Password123!",
            role="user",
        )
        self.user_b = User.objects.create_user(
            username="conc_b",
            email="conc_b@example.com",
            password="Password123!",
            role="user",
        )

    def test_simultaneous_last_seat_booking_allows_strictly_one(self):
        event = Event.objects.create(
            code="LAST-SEAT-1",
            name="Last Seat Concert",
            venue="Ahmedabad",
            category="concert",
            start_time=timezone.now() + timedelta(days=7),
            ticket_price=Decimal("500.00"),
            seats_available=1,
        )

        def book_as(user):
            client = APIClient()
            client.force_authenticate(user=user)
            return client.post(f"/api/events/{event.id}/book", {"tickets": 1}, format="json").status_code

        s1, s2 = _run_parallel(lambda: book_as(self.user_a), lambda: book_as(self.user_b))
        assert sorted([s1, s2]) == [201, 400]

        event.refresh_from_db()
        assert event.seats_available == 0
        assert Booking.objects.filter(event=event, status=Booking.Status.CONFIRMED).count() == 1

    def test_simultaneous_duplicate_cancellation_restores_seats_once(self):
        event = Event.objects.create(
            code="CONC-CANCEL",
            name="Cancel Race Event",
            venue="Surat",
            category="theatre",
            start_time=timezone.now() + timedelta(days=7),
            ticket_price=Decimal("300.00"),
            seats_available=7,
        )
        booking = Booking.objects.create(
            user=self.user_a,
            event=event,
            tickets=3,
            unit_price=Decimal("300.00"),
            total_price=Decimal("900.00"),
            status=Booking.Status.CONFIRMED,
        )

        def cancel_once():
            client = APIClient()
            client.force_authenticate(user=self.user_a)
            return client.post(f"/api/bookings/{booking.id}/cancel").status_code

        s1, s2 = _run_parallel(cancel_once, cancel_once)
        assert sorted([s1, s2]) == [200, 400]

        event.refresh_from_db()
        booking.refresh_from_db()
        assert event.seats_available == 10
        assert booking.status == Booking.Status.CANCELLED

    def test_concurrent_price_update_and_booking_maintain_consistent_snapshot(self):
        event = Event.objects.create(
            code="PRICE-RACE",
            name="Price Race Summit",
            venue="Gandhinagar",
            category="conference",
            start_time=timezone.now() + timedelta(days=8),
            ticket_price=Decimal("500.00"),
            seats_available=10,
        )

        def update_price():
            client = APIClient()
            client.force_authenticate(user=self.admin)
            return client.put(
                f"/api/events/{event.id}",
                {
                    "code": "PRICE-RACE",
                    "name": "Price Race Summit",
                    "venue": "Gandhinagar",
                    "category": "conference",
                    "start_time": event.start_time.isoformat(),
                    "ticket_price": "800.00",
                },
                format="json",
            ).status_code

        def book_two():
            client = APIClient()
            client.force_authenticate(user=self.user_a)
            res = client.post(f"/api/events/{event.id}/book", {"tickets": 2}, format="json")
            return res.status_code, res.json()

        upd_status, (bk_status, bk_body) = _run_parallel(update_price, book_two)
        assert upd_status == 200
        assert bk_status == 201
        assert Decimal(bk_body["unit_price"]) in (Decimal("500.00"), Decimal("800.00"))
        assert Decimal(bk_body["total_price"]) == Decimal(bk_body["unit_price"]) * 2

        event.refresh_from_db()
        assert event.seats_available == 8

    def test_concurrent_add_seats_and_booking_preserve_exact_inventory(self):
        event = Event.objects.create(
            code="ADD-RACE",
            name="Seat Add Race",
            venue="Vadodara",
            category="sports",
            start_time=timezone.now() + timedelta(days=9),
            ticket_price=Decimal("250.00"),
            seats_available=10,
        )

        def add_fifty():
            client = APIClient()
            client.force_authenticate(user=self.admin)
            return client.post(f"/api/events/{event.id}/add-seats", {"seats": 50}, format="json").status_code

        def book_four():
            client = APIClient()
            client.force_authenticate(user=self.user_b)
            return client.post(f"/api/events/{event.id}/book", {"tickets": 4}, format="json").status_code

        s1, s2 = _run_parallel(add_fifty, book_four)
        assert s1 == 200
        assert s2 == 201
        event.refresh_from_db()
        assert event.seats_available == 56

    def test_booking_failure_rolls_back_seat_deduction(self):
        event = Event.objects.create(
            code="ROLLBACK-1",
            name="Rollback Check",
            venue="Rajkot",
            category="concert",
            start_time=timezone.now() + timedelta(days=10),
            ticket_price=Decimal("400.00"),
            seats_available=10,
        )
        with patch("bookings.services.Booking.objects.create", side_effect=RuntimeError("DB failure")):
            with pytest.raises(RuntimeError):
                book_tickets(user=self.user_a, event_id=event.id, tickets=3)

        event.refresh_from_db()
        assert event.seats_available == 10
        assert Booking.objects.filter(event=event).count() == 0
