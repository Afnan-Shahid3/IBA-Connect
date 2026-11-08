from django.contrib.auth import authenticate
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import UserSerializer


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