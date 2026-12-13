"""Red-Green TDD tests for authentication, JWT protection, and role security."""

from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

User = get_user_model()


@pytest.mark.django_db
class TestAuthenticationEndpoints:
    def setup_method(self):
        self.client = APIClient()

    def test_register_creates_user_hashes_password_and_prevents_admin_escalation(self):
        response = self.client.post(
            "/api/auth/register",
            {
                "username": "abhishek",
                "email": "abhishek@example.com",
                "password": "StrongPassword123!",
                "role": "admin",
                "is_staff": True,
                "is_superuser": True,
            },
            format="json",
        )
        assert response.status_code == 201
        data = response.json()
        assert data["user"]["username"] == "abhishek"
        assert data["user"]["email"] == "abhishek@example.com"
        assert data["user"]["role"] == "user"
        assert "access" in data and "refresh" in data

        created = User.objects.get(username="abhishek")
        assert created.password != "StrongPassword123!"
        assert created.check_password("StrongPassword123!")
        assert created.role == "user"
        assert not created.is_staff
        assert not created.is_superuser

    def test_register_rejects_duplicate_email_and_username(self):
        User.objects.create_user(
            username="existing",
            email="existing@example.com",
            password="Password123!",
        )

        dup_email = self.client.post(
            "/api/auth/register",
            {
                "username": "new_user",
                "email": "existing@example.com",
                "password": "Password123!",
            },
            format="json",
        )
        assert dup_email.status_code == 400

        dup_username = self.client.post(
            "/api/auth/register",
            {
                "username": "existing",
                "email": "other@example.com",
                "password": "Password123!",
            },
            format="json",
        )
        assert dup_username.status_code == 400

    def test_login_succeeds_with_username_or_email_and_rejects_invalid_credentials(self):
        User.objects.create_user(
            username="meera",
            email="meera@example.com",
            password="StrongPassword123!",
            role="admin",
        )

        by_username = self.client.post(
            "/api/auth/login",
            {"username": "meera", "password": "StrongPassword123!"},
            format="json",
        )
        assert by_username.status_code == 200
        assert by_username.json()["user"]["role"] == "admin"
        assert "access" in by_username.json()

        by_email = self.client.post(
            "/api/auth/login",
            {"username": "meera@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        assert by_email.status_code == 200

        bad_pass = self.client.post(
            "/api/auth/login",
            {"username": "meera", "password": "WrongPassword!"},
            format="json",
        )
        assert bad_pass.status_code == 401

    def test_protected_routes_reject_unauthenticated_invalid_and_expired_jwt(self):
        user = User.objects.create_user(
            username="reader",
            email="reader@example.com",
            password="StrongPassword123!",
        )

        # Unauthenticated must be 401 (never 301 redirect)
        anon_res = self.client.get("/api/events")
        assert anon_res.status_code == 401

        # Invalid token
        self.client.credentials(HTTP_AUTHORIZATION="Bearer not.a.valid.jwt")
        bad_res = self.client.get("/api/events")
        assert bad_res.status_code == 401

        # Expired token
        expired = AccessToken.for_user(user)
        expired.set_exp(lifetime=timedelta(seconds=-10))
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {str(expired)}")
        exp_res = self.client.get("/api/events")
        assert exp_res.status_code == 401
