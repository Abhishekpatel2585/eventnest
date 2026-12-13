"""Pytest fixtures enforcing isolated MySQL/MariaDB test database usage."""

import pytest
from django.conf import settings
from django.db import connection


@pytest.fixture(autouse=True, scope="session")
def _verify_test_db_isolation(django_db_setup):
    """Ensure tests run exclusively against an isolated test_* database."""
    assert settings.DATABASES["default"]["ENGINE"] == "django.db.backends.mysql"
    assert settings.TEST_DB_NAME != settings.DB_NAME
    assert settings.TEST_DB_NAME.startswith("test_")
    assert connection.settings_dict["NAME"] == settings.TEST_DB_NAME
