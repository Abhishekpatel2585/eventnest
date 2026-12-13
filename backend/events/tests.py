"""Red-Green TDD tests for Event CRUD, permissions, uniqueness, and search filters."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APIClient

User = get_user_model()


@pytest.mark.django_db
class TestEventsEndpoints:
    def setup_method(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username="admin1",
            email="admin1@example.com",
            password="Password123!",
            role="admin",
        )
        self.user = User.objects.create_user(
            username="user1",
            email="user1@example.com",
            password="Password123!",
            role="user",
        )
        self.future_time = (timezone.now() + timedelta(days=10)).isoformat()
        self.future_later = (timezone.now() + timedelta(days=20)).isoformat()

    def _auth(self, user):
        self.client.force_authenticate(user=user)

    def test_admin_creates_event_with_normalized_code_and_non_admin_forbidden(self):
        payload = {
            "code": "  amd-garba-27 ",
            "name": "Sabarmati Navratri Night",
            "venue": "GMDC Ground, Ahmedabad",
            "category": "concert",
            "start_time": self.future_time,
            "ticket_price": "799.00",
            "seats_available": 150,
        }
        self._auth(self.user)
        forbidden = self.client.post("/api/events", payload, format="json")
        assert forbidden.status_code == 403

        self._auth(self.admin)
        created = self.client.post("/api/events", payload, format="json")
        assert created.status_code == 201
        data = created.json()
        assert data["code"] == "AMD-GARBA-27"
        assert Decimal(data["ticket_price"]) == Decimal("799.00")
        assert data["seats_available"] == 150

        # Duplicate normalized code rejected
        dup = self.client.post("/api/events", {**payload, "code": "amd-garba-27"}, format="json")
        assert dup.status_code == 400

    def test_update_allows_unchanged_code_rejects_other_code_and_preserves_seats_if_omitted(self):
        self._auth(self.admin)
        ev1 = self.client.post(
            "/api/events",
            {
                "code": "EV-ONE",
                "name": "Event One",
                "venue": "Surat",
                "category": "conference",
                "start_time": self.future_time,
                "ticket_price": "500.00",
                "seats_available": 100,
            },
            format="json",
        ).json()
        self.client.post(
            "/api/events",
            {
                "code": "EV-TWO",
                "name": "Event Two",
                "venue": "Vadodara",
                "category": "sports",
                "start_time": self.future_later,
                "ticket_price": "900.00",
                "seats_available": 60,
            },
            format="json",
        )

        # Unchanged code succeeds; omitting seats_available preserves 100
        upd = self.client.put(
            f"/api/events/{ev1['id']}",
            {
                "code": " ev-one ",
                "name": "Event One Updated",
                "venue": "Surat",
                "category": "conference",
                "start_time": self.future_time,
                "ticket_price": "650.00",
            },
            format="json",
        )
        assert upd.status_code == 200
        assert upd.json()["name"] == "Event One Updated"
        assert upd.json()["seats_available"] == 100

        # Conflicting code fails
        conflict = self.client.put(
            f"/api/events/{ev1['id']}",
            {
                "code": "EV-TWO",
                "name": "Event One Updated",
                "venue": "Surat",
                "category": "conference",
                "start_time": self.future_time,
                "ticket_price": "650.00",
            },
            format="json",
        )
        assert conflict.status_code == 400

        # Normal user cannot update or delete
        self._auth(self.user)
        assert self.client.put(f"/api/events/{ev1['id']}", {}, format="json").status_code == 403
        assert self.client.delete(f"/api/events/{ev1['id']}").status_code == 403

        # Admin can delete event without bookings
        self._auth(self.admin)
        assert self.client.delete(f"/api/events/{ev1['id']}").status_code == 204

    def test_upcoming_list_excludes_past_and_search_supports_combined_filters_and_validates_ranges(self):
        self._auth(self.admin)
        past_time = (timezone.now() - timedelta(days=1)).isoformat()
        self.client.post(
            "/api/events",
            {
                "code": "PAST-EV",
                "name": "Past Show",
                "venue": "Rajkot",
                "category": "theatre",
                "start_time": past_time,
                "ticket_price": "300.00",
                "seats_available": 50,
            },
            format="json",
        )
        self.client.post(
            "/api/events",
            {
                "code": "SURAT-CONF",
                "name": "Gujarat Cloud Summit",
                "venue": "SIECC Sarsana, Surat",
                "category": "conference",
                "start_time": self.future_time,
                "ticket_price": "1200.00",
                "seats_available": 80,
            },
            format="json",
        )
        self.client.post(
            "/api/events",
            {
                "code": "AMD-SPORT",
                "name": "Ahmedabad Marathon",
                "venue": "Sabarmati Riverfront, Ahmedabad",
                "category": "sports",
                "start_time": self.future_later,
                "ticket_price": "400.00",
                "seats_available": 200,
            },
            format="json",
        )

        self._auth(self.user)
        upcoming = self.client.get("/api/events")
        assert upcoming.status_code == 200
        codes = [ev["code"] for ev in upcoming.json()]
        assert "PAST-EV" not in codes
        assert codes == ["SURAT-CONF", "AMD-SPORT"]

        # Combined search
        start_d = (timezone.now() + timedelta(days=5)).date().isoformat()
        end_d = (timezone.now() + timedelta(days=15)).date().isoformat()
        search = self.client.get(
            "/api/events/search",
            {
                "name": "Cloud",
                "venue": "Surat",
                "category": "conference",
                "start_date": start_d,
                "end_date": end_d,
                "min_price": "1000",
                "max_price": "1500",
            },
        )
        assert search.status_code == 200
        assert [ev["code"] for ev in search.json()] == ["SURAT-CONF"]

        # Invalid price range
        bad_price = self.client.get("/api/events/search", {"min_price": "1000", "max_price": "200"})
        assert bad_price.status_code == 400

        # Invalid date range
        bad_date = self.client.get("/api/events/search", {"start_date": end_d, "end_date": start_d})
        assert bad_date.status_code == 400

        # Unauthenticated search rejected
        self.client.force_authenticate(user=None)
        assert self.client.get("/api/events/search").status_code == 401
