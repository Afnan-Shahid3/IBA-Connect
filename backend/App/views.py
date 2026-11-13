from django.contrib.auth import authenticate
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from django.db import transaction
from django.core import signing

from .serializers import UserSerializer, RegisterSerializer
from .models import User, AlumniProfile
from .utils import role_for_graduation_year
from .emails import send_confirmation_email
from .tokens import read_confirmation_token


def error(code, message):
    return Response({"code": code, "message": message}, status=code)


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get("email", "")
        password = request.data.get("password", "")

        user = authenticate(request, email=email, password=password)
        if user is None:
            return error(401, "Invalid email or password.")

        if not user.is_verified:
            return error(403, "Account is not confirmed yet. Check your email for the confirmation link.")

        token = str(RefreshToken.for_user(user).access_token)
        return Response({"token": token, "user": UserSerializer(user).data})


class RegisterView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if User.objects.filter(email=data["email"]).exists():
            return error(409, "An account with this email already exists.")

        with transaction.atomic():
            user = User.objects.create_user(
                email=data["email"],
                password=data["password"],
                full_name=data["name"],
                program=data["program"],
                graduation_year=data["graduationYear"],
                role=role_for_graduation_year(data["graduationYear"]),
            )
            send_confirmation_email(user)

        return Response(
            {"message": "Account created. Check your email to confirm it.", "userId": str(user.id)},
            status=201,
        )

class ConfirmEmailView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request, token):
        try:
            data = read_confirmation_token(token)
        except signing.SignatureExpired:
            return error(404, "This confirmation link has expired.")
        except signing.BadSignature:
            return error(400, "This confirmation link is invalid.")

        try:
            user = User.objects.get(id=data["uid"])
        except (User.DoesNotExist, KeyError):
            return error(404, "Account not found.")

        if user.is_verified:
            return error(400, "This link has already been used.")

        with transaction.atomic():
            user.is_verified = True
            user.save(update_fields=["is_verified"])
            if user.role == User.Role.ALUMNI:
                AlumniProfile.objects.get_or_create(user=user)

        return Response({"message": "Account activated. You can now log in."})