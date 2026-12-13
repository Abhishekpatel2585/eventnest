"""Red-Green TDD tests for bookings, cancellation, add-seats, 409 delete, and TEST101."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event

User = get_user_model()


@pytest.mark.django_db
class TestBookingsAndSeatManagement:
    def setup_method(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username="admin_bk",
            email="admin_bk@example.com",
            password="Password123!",
            role="admin",
        )
        self.user_a = User.objects.create_user(
            username="user_a",
            email="user_a@example.com",
            password="Password123!",
            role="user",
        )
        self.user_b = User.objects.create_user(
            username="user_b",
            email="user_b@example.com",
            password="Password123!",
            role="user",
        )
        self.future_event = Event.objects.create(
            code="AMD-FEST",
            name="Ahmedabad Music Fest",
            venue="Riverfront, Ahmedabad",
            category="concert",
            start_time=timezone.now() + timedelta(days=5),
            ticket_price=Decimal("500.00"),
            seats_available=10,
        )
        self.past_event = Event.objects.create(
            code="OLD-FEST",
            name="Past Event",
            venue="Surat",
            category="concert",
            start_time=timezone.now() - timedelta(minutes=1),
            ticket_price=Decimal("400.00"),
            seats_available=20,
        )

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def test_unauthenticated_booking_and_seat_routes_return_401(self):
        assert self.client.post(f"/api/events/{self.future_event.id}/book", {"tickets": 1}, format="json").status_code == 401
        assert self.client.post(f"/api/events/{self.future_event.id}/add-seats", {"seats": 10}, format="json").status_code == 401
        assert self.client.get("/api/bookings/me").status_code == 401
        assert self.client.post("/api/bookings/1/cancel").status_code == 401

    @pytest.mark.parametrize(
        "payload",
        [
            {},
            {"tickets": 0},
            {"tickets": -3},
            {"tickets": 1.5},
            {"tickets": True},
            {"tickets": False},
            {"tickets": "abc"},
        ],
    )
    def test_invalid_ticket_quantities_rejected_without_changing_seats(self, payload):
        self._auth(self.user_a)
        res = self.client.post(f"/api/events/{self.future_event.id}/book", payload, format="json")
        assert res.status_code == 400
        self.future_event.refresh_from_db()
        assert self.future_event.seats_available == 10

    def test_booking_validation_boundaries_and_server_price_enforcement(self):
        self._auth(self.user_a)

        # Past / started event
        past_res = self.client.post(
            f"/api/events/{self.past_event.id}/book",
            {"tickets": 1},
            format="json",
        )
        assert past_res.status_code == 400

        # Non-existent event
        missing_res = self.client.post("/api/events/999999/book", {"tickets": 1}, format="json")
        assert missing_res.status_code == 404

        # Overbooking
        over_res = self.client.post(
            f"/api/events/{self.future_event.id}/book",
            {"tickets": 11},
            format="json",
        )
        assert over_res.status_code == 400
        self.future_event.refresh_from_db()
        assert self.future_event.seats_available == 10

        # Booking exact remaining seats; client-supplied price ignored
        ok_res = self.client.post(
            f"/api/events/{self.future_event.id}/book",
            {"tickets": 10, "unit_price": "1.00", "total_price": "1.00"},
            format="json",
        )
        assert ok_res.status_code == 201
        body = ok_res.json()
        assert Decimal(body["unit_price"]) == Decimal("500.00")
        assert Decimal(body["total_price"]) == Decimal("5000.00")
        assert body["status"] == "confirmed"
        self.future_event.refresh_from_db()
        assert self.future_event.seats_available == 0

        # Sold-out rejection
        sold_out = self.client.post(
            f"/api/events/{self.future_event.id}/book",
            {"tickets": 1},
            format="json",
        )
        assert sold_out.status_code == 400

    def test_two_user_isolation_cancellation_boundary_and_historical_delete_409(self):
        self._auth(self.user_a)
        b_res = self.client.post(
            f"/api/events/{self.future_event.id}/book",
            {"tickets": 4},
            format="json",
        )
        assert b_res.status_code == 201
        booking_id = b_res.json()["id"]

        # User B cannot view or cancel User A's booking
        self._auth(self.user_b)
        assert self.client.get("/api/bookings/me").json() == []
        other_cancel = self.client.post(f"/api/bookings/{booking_id}/cancel")
        assert other_cancel.status_code in (403, 404)
        self.future_event.refresh_from_db()
        assert self.future_event.seats_available == 6

        # Event with booking cannot be deleted (409)
        self._auth(self.admin)
        del_res = self.client.delete(f"/api/events/{self.future_event.id}")
        assert del_res.status_code == 409

        # Started event cancellation rejected
        self.future_event.start_time = timezone.now() - timedelta(seconds=1)
        self.future_event.save()
        self._auth(self.user_a)
        started_cancel = self.client.post(f"/api/bookings/{booking_id}/cancel")
        assert started_cancel.status_code == 400
        self.future_event.refresh_from_db()
        assert self.future_event.seats_available == 6

    def test_add_seats_validation_and_rbac(self):
        self._auth(self.user_a)
        assert (
            self.client.post(
                f"/api/events/{self.future_event.id}/add-seats",
                {"seats": 10},
                format="json",
            ).status_code
            == 403
        )

        self._auth(self.admin)
        for bad in ({}, {"seats": 0}, {"seats": -5}, {"seats": True}, {"seats": 2.5}):
            assert (
                self.client.post(
                    f"/api/events/{self.future_event.id}/add-seats",
                    bad,
                    format="json",
                ).status_code
                == 400
            )
        self.future_event.refresh_from_db()
        assert self.future_event.seats_available == 10

    def test_real_world_test101_end_to_end_sequence(self):
        self._auth(self.admin)
        ev = self.client.post(
            "/api/events",
            {
                "code": "TEST101",
                "name": "Test101 Gala",
                "venue": "Gift City, Gandhinagar",
                "category": "conference",
                "start_time": (timezone.now() + timedelta(days=15)).isoformat(),
                "ticket_price": "500.00",
                "seats_available": 100,
            },
            format="json",
        ).json()
        ev_id = ev["id"]

        # 1. User A books 3 -> seats 97, total 1500
        self._auth(self.user_a)
        a_book = self.client.post(f"/api/events/{ev_id}/book", {"tickets": 3}, format="json")
        assert a_book.status_code == 201
        assert Decimal(a_book.json()["total_price"]) == Decimal("1500.00")
        assert Event.objects.get(pk=ev_id).seats_available == 97

        # 2. User B books 2 -> seats 95, total 1000
        self._auth(self.user_b)
        b_book = self.client.post(f"/api/events/{ev_id}/book", {"tickets": 2}, format="json")
        assert b_book.status_code == 201
        assert Decimal(b_book.json()["total_price"]) == Decimal("1000.00")
        assert Event.objects.get(pk=ev_id).seats_available == 95

        # 3. User A cancels -> seats 98
        self._auth(self.user_a)
        a_cancel = self.client.post(f"/api/bookings/{a_book.json()['id']}/cancel")
        assert a_cancel.status_code == 200
        assert a_cancel.json()["status"] == "cancelled"
        assert Event.objects.get(pk=ev_id).seats_available == 98
        assert self.client.get("/api/bookings/me").json()[0]["status"] == "cancelled"

        # 4. User A cancels again -> rejected, seats 98
        dup_cancel = self.client.post(f"/api/bookings/{a_book.json()['id']}/cancel")
        assert dup_cancel.status_code == 400
        assert Event.objects.get(pk=ev_id).seats_available == 98

        # 5. Admin adds 50 seats -> seats 148
        self._auth(self.admin)
        add_res = self.client.post(f"/api/events/{ev_id}/add-seats", {"seats": 50}, format="json")
        assert add_res.status_code == 200
        assert add_res.json()["seats_available"] == 148
        assert Event.objects.get(pk=ev_id).seats_available == 148

        # 6. Admin changes price to 800 -> User B's previous booking remains 1000
        upd_res = self.client.put(
            f"/api/events/{ev_id}",
            {
                "code": "TEST101",
                "name": "Test101 Gala",
                "venue": "Gift City, Gandhinagar",
                "category": "conference",
                "start_time": ev["start_time"],
                "ticket_price": "800.00",
            },
            format="json",
        )
        assert upd_res.status_code == 200
        self._auth(self.user_b)
        b_history = self.client.get("/api/bookings/me").json()
        assert len(b_history) == 1
        assert Decimal(b_history[0]["total_price"]) == Decimal("1000.00")

        # 7. User B attempts 149 tickets -> rejected, seats 148
        over_res = self.client.post(f"/api/events/{ev_id}/book", {"tickets": 149}, format="json")
        assert over_res.status_code == 400
        assert Event.objects.get(pk=ev_id).seats_available == 148
