"""Serializers for user registration, login, and safe user representation."""

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db.models import Q
from rest_framework import serializers

User = get_user_model()


class UserPublicSerializer(serializers.ModelSerializer):
    """Read-only public representation of an authenticated user."""

    role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "username", "email", "role")

    def get_role(self, obj) -> str:
        return User.Role.ADMIN if obj.is_admin_role else User.Role.USER


class RegisterSerializer(serializers.Serializer):
    """Validates and creates standard non-admin user accounts."""

    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)

    def validate_username(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Username cannot be blank.")
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("A user with that username already exists.")
        return cleaned

    def validate_email(self, value: str) -> str:
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError("A user with that email already exists.")
        return cleaned

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
            role=User.Role.USER,
        )


class LoginSerializer(serializers.Serializer):
    """Validates login credentials by username or email."""

    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def authenticate_user(self):
        identifier = self.validated_data["username"].strip()
        password = self.validated_data["password"]
        user = User.objects.filter(
            Q(username__iexact=identifier) | Q(email__iexact=identifier)
        ).first()
        if user and user.is_active and user.check_password(password):
            return user
        return None
