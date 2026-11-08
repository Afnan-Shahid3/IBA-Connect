from rest_framework import serializers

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