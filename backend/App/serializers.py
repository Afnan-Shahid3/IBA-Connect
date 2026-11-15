from rest_framework import serializers

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError

from .models import User


class UserSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="full_name", read_only=True)
    graduationYear = serializers.IntegerField(source="graduation_year", read_only=True)
    role = serializers.CharField(source="get_role_display", read_only=True)
    isConfirmed = serializers.BooleanField(source="is_verified", read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "name", "program", "graduationYear", "role", "isConfirmed"]
        read_only_fields = fields


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    name = serializers.CharField(max_length=150)
    program = serializers.CharField(max_length=100)
    graduationYear = serializers.IntegerField(min_value=1950, max_value=2100)

    def validate_email(self, value):
        value = value.strip().lower()
        domain = settings.ALLOWED_EMAIL_DOMAIN
        if not value.endswith("@" + domain):
            raise serializers.ValidationError(f"Use your IBA email (@{domain}).")
        return value

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as e:
            raise serializers.ValidationError(list(e.messages))
        return value

class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True)