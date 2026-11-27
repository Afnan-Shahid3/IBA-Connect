from django.test import TestCase, override_settings
from django.urls import path
from rest_framework.response import Response
from rest_framework.test import APIClient
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User
from .permissions import IsAlumniOrReadOnly


# A stand in for the real postings endpoint (IC-16) so the role rules can be
# tested now. The real view should use the same permission classes.
class FakePostingView(APIView):
    permission_classes = APIView.permission_classes + [IsAlumniOrReadOnly]

    def get(self, request):
        return Response([])

    def post(self, request):
        return Response({"ok": True}, status=201)


urlpatterns = [path("postings/", FakePostingView.as_view())]


def make_user(email, role, verified=True):
    return User.objects.create_user(
        email=email,
        password="Str0ng!pass123",
        full_name="Test User",
        program="BSCS",
        graduation_year=2022 if role == User.Role.ALUMNI else 2028,
        role=role,
        is_verified=verified,
    )


def client_for(user):
    client = APIClient()
    token = RefreshToken.for_user(user).access_token
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


@override_settings(ROOT_URLCONF=__name__)
class RoleAccessTests(TestCase):
    """IC-12 acceptance criteria."""

    def setUp(self):
        self.student = make_user("student@khi.iba.edu.pk", User.Role.STUDENT)
        self.alumni = make_user("alumni@khi.iba.edu.pk", User.Role.ALUMNI)

    def test_student_cannot_create_posting(self):
        res = client_for(self.student).post("/postings/", {}, format="json")
        self.assertEqual(res.status_code, 403)
        self.assertEqual(res.data["message"], "Only alumni can create or change postings.")

    def test_student_can_still_browse(self):
        self.assertEqual(client_for(self.student).get("/postings/").status_code, 200)

    def test_alumni_can_create_posting(self):
        res = client_for(self.alumni).post("/postings/", {}, format="json")
        self.assertEqual(res.status_code, 201)

    def test_no_token_returns_401(self):
        self.assertEqual(APIClient().get("/postings/").status_code, 401)
        self.assertEqual(APIClient().post("/postings/", {}).status_code, 401)

    def test_bad_token_returns_401(self):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION="Bearer not-a-real-token")
        self.assertEqual(client.get("/postings/").status_code, 401)

    def test_unconfirmed_user_is_blocked(self):
        unconfirmed = make_user("new@khi.iba.edu.pk", User.Role.ALUMNI, verified=False)
        self.assertEqual(client_for(unconfirmed).post("/postings/", {}).status_code, 403)


class ProfileTests(TestCase):
    """IC-13 acceptance criteria."""

    url = "/api/v1/profile/"

    def setUp(self):
        self.user = make_user("zainab@khi.iba.edu.pk", User.Role.STUDENT)
        self.client = client_for(self.user)

    def test_view_profile(self):
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["email"], "zainab@khi.iba.edu.pk")
        self.assertEqual(res.data["role"], "Student")
        self.assertEqual(res.data["graduationYear"], 2028)
        self.assertEqual(res.data["name"], "Test User")

    def test_edit_name_and_program(self):
        res = self.client.patch(self.url, {"name": "  Zainab Fasih ", "program": "BSCS 2027"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["message"], "Profile updated.")
        self.user.refresh_from_db()
        self.assertEqual(self.user.full_name, "Zainab Fasih")
        self.assertEqual(self.user.program, "BSCS 2027")

    def test_email_cannot_be_changed(self):
        res = self.client.patch(self.url, {"email": "other@khi.iba.edu.pk"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("email", res.data["message"])
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, "zainab@khi.iba.edu.pk")

    def test_role_and_year_cannot_be_changed(self):
        res = self.client.patch(self.url, {"role": "alumni", "graduationYear": 2020}, format="json")
        self.assertEqual(res.status_code, 400)
        self.user.refresh_from_db()
        self.assertEqual(self.user.role, User.Role.STUDENT)

    def test_empty_name_is_rejected(self):
        res = self.client.patch(self.url, {"name": "   "}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("Name can't be empty", res.data["message"])

    def test_profile_needs_login(self):
        self.assertEqual(APIClient().get(self.url).status_code, 401)


class PublicAuthEndpointsStillOpen(TestCase):
    """The new default permissions must not lock out the auth endpoints."""

    def test_login_is_public(self):
        res = APIClient().post("/api/v1/auth/login/", {"email": "x@khi.iba.edu.pk", "password": "x"}, format="json")
        self.assertEqual(res.status_code, 401)  # wrong password, but not blocked

    def test_register_is_public(self):
        res = APIClient().post("/api/v1/auth/register/", {}, format="json")
        self.assertEqual(res.status_code, 400)  # validation error, but not blocked
