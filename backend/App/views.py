from django.contrib.auth import authenticate
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from django.db import transaction
from django.core import signing
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.http import urlsafe_base64_decode

from .serializers import (
    UserSerializer, RegisterSerializer, PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer, ProfileUpdateSerializer,
    PostingSerializer, CompanySerializer,
    PublicAlumniProfileSerializer, PublicUserSerializer,
    PostingCreateSerializer, CompanyCreateSerializer
)
from .models import User, AlumniProfile, Posting, Company
from .utils import role_for_graduation_year, find_similar_company
from .emails import send_confirmation_email, send_password_reset_email
from .tokens import read_confirmation_token
from .permissions import IsAlumni
import uuid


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


class PasswordResetRequestView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()

        user = User.objects.filter(email=email, is_verified=True, is_active=True).first()
        if user:
            send_password_reset_email(user)

        # Same answer whether or not the account exists
        return Response(
            {"message": "If an account exists for this email, a reset link has been sent."}
        )


class PasswordResetConfirmView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            user_id = urlsafe_base64_decode(data["uid"]).decode()
            user = User.objects.get(pk=user_id)
        except (ValueError, TypeError, OverflowError, User.DoesNotExist, DjangoValidationError):
            user = None

        if user is None or not default_token_generator.check_token(user, data["token"]):
            return error(400, "This reset link is invalid or has expired.")

        try:
            validate_password(data["password"], user)
        except DjangoValidationError as e:
            return error(400, " ".join(e.messages))

        user.set_password(data["password"])
        user.save(update_fields=["password"])
        return Response({"message": "Password updated. You can now log in."})

class ProfileView(APIView):
    """GET or PATCH the logged in user's own profile (IC-13).

    Uses the default permissions: logged in and email confirmed.
    """

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {"message": "Profile updated.", "user": UserSerializer(request.user).data}
        )

class PostingPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "pageSize"
    max_page_size = 50


ORDERING_FIELDS = {"createdAt": "created_at", "deadline": "deadline", "title": "title"}


class PostingListView(generics.ListCreateAPIView):
    pagination_class = PostingPagination

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsAlumni()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return PostingCreateSerializer
        return PostingSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        posting = serializer.save(created_by=request.user)
        return Response(PostingSerializer(posting).data, status=201)

    def get_queryset(self):
        params = self.request.query_params
        qs = Posting.objects.filter(status=Posting.Status.ACTIVE).select_related("company")

        company = params.get("company")
        if company:
            try:
                uuid.UUID(company)
            except ValueError:
                raise ValidationError({"company": "Must be a valid company id."})
            qs = qs.filter(company_id=company)

        role_type = params.get("roleType")
        if role_type:
            if role_type not in Posting.RoleType.values:
                raise ValidationError({"roleType": "Must be internship or fulltime."})
            qs = qs.filter(role_type=role_type)

        posting_type = params.get("type")
        if posting_type:
            if posting_type not in Posting.Type.values:
                raise ValidationError({"type": "Must be Referral or Shared."})
            qs = qs.filter(type=posting_type)

        ordering = params.get("ordering", "-createdAt")
        field = ORDERING_FIELDS.get(ordering.lstrip("-"))
        if field is None:
            raise ValidationError({"ordering": "Use createdAt, deadline or title (prefix - for descending)."})
        prefix = "-" if ordering.startswith("-") else ""
        return qs.order_by(prefix + field, "id")  # "id" keeps pages stable

class CompanyListView(generics.ListCreateAPIView):
    pagination_class = PostingPagination
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        return CompanyCreateSerializer if self.request.method == "POST" else CompanySerializer

    def get_queryset(self):
        qs = Company.objects.all()
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(name__icontains=search)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        similar = find_similar_company(serializer.validated_data["name"])
        if similar:
            return error(
                409,
                f'A similar company already exists: "{similar.name}". Select it instead of adding a new one.',
            )
        company = serializer.save(industry=serializer.validated_data.get("industry") or None)
        return Response(CompanySerializer(company).data, status=201)


class PostingDetailView(generics.RetrieveAPIView):
    serializer_class = PostingSerializer
    permission_classes = [IsAuthenticated]
    queryset = Posting.objects.select_related("company")


class PublicUserView(generics.RetrieveAPIView):
    serializer_class = PublicUserSerializer
    permission_classes = [IsAuthenticated]
    queryset = User.objects.filter(is_active=True, is_verified=True).select_related(
        "alumni_profile__current_employer"
    )