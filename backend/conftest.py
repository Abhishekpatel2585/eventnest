"""Pytest fixtures enforcing isolated MySQL test database usage."""

import pytest
from django.conf import settings


@pytest.fixture(autouse=True, scope="session")
def _verify_test_db_isolation(django_db_setup):
    """Ensure tests run exclusively against an isolated test_* MySQL database."""
    db_cfg = settings.DATABASES["default"]
    assert db_cfg["ENGINE"] == "django.db.backends.mysql"
    test_name = db_cfg["TEST"]["NAME"]
    assert test_name != db_cfg["NAME"]
    assert test_name.startswith("test_")
