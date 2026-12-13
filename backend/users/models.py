"""Custom User model with unique email and role-based access control."""

from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Application user storing unique email and explicit user/admin role."""

    class Role(models.TextChoices):
        USER = "user", "User"
        ADMIN = "admin", "Admin"

    email = models.EmailField(unique=True)
    role = models.CharField(
        max_length=10,
        choices=Role.choices,
        default=Role.USER,
    )

    @property
    def is_admin_role(self) -> bool:
        """Return True for admin users or Django superusers."""
        return self.role == self.Role.ADMIN or self.is_superuser
