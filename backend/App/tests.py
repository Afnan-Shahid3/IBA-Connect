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


# ---------------------------------------------------------------------------
# IC-25 apply to a posting, IC-26 student updates status on Shared postings
# ---------------------------------------------------------------------------
from datetime import date, timedelta  # noqa: E402

from .models import Application, Company, Posting  # noqa: E402


def make_posting(author, type_=Posting.Type.SHARED, **extra):
    company, _ = Company.objects.get_or_create(name="Acme")
    fields = dict(
        type=type_, title=f"{type_} role", description="Do things",
        role_type=Posting.RoleType.INTERNSHIP, company=company, created_by=author,
    )
    if type_ == Posting.Type.REFERRAL:
        fields.update(requirements="Python", deadline=date.today() + timedelta(days=7))
    else:
        fields.update(external_url="https://example.com/job")
    fields.update(extra)
    return Posting.objects.create(**fields)


class ApplyTests(TestCase):
    """IC-25 acceptance criteria."""

    def setUp(self):
        self.alumni = make_user("alumni@khi.iba.edu.pk", User.Role.ALUMNI)
        self.student = make_user("student@khi.iba.edu.pk", User.Role.STUDENT)
        self.client = client_for(self.student)
        self.shared = make_posting(self.alumni, Posting.Type.SHARED)
        self.referral = make_posting(self.alumni, Posting.Type.REFERRAL)

    def apply(self, posting, body=None, client=None):
        return (client or self.client).post(f"/api/v1/postings/{posting.id}/apply/", body or {}, format="json")

    def test_apply_creates_application_with_status_applied(self):
        res = self.apply(self.shared)
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["status"], "Applied")
        self.assertEqual(Application.objects.get().applicant, self.student)

    def test_cannot_apply_twice(self):
        self.apply(self.shared)
        res = self.apply(self.shared)
        self.assertEqual(res.status_code, 409)
        self.assertEqual(Application.objects.count(), 1)

    def test_shared_is_tracked_by_student_referral_by_alumni(self):
        self.assertEqual(self.apply(self.shared).data["trackedBy"], "student")
        self.assertEqual(self.apply(self.referral).data["trackedBy"], "alumni")

    def test_referral_keeps_cover_note_shared_ignores_it(self):
        self.assertEqual(self.apply(self.referral, {"coverNote": " Hi there "}).data["coverNote"], "Hi there")
        self.assertEqual(self.apply(self.shared, {"coverNote": "ignored"}).data["coverNote"], "")

    def test_cover_note_too_long(self):
        self.assertEqual(self.apply(self.referral, {"coverNote": "x" * 1001}).status_code, 400)

    def test_cannot_apply_to_closed_posting(self):
        closed = make_posting(self.alumni, status=Posting.Status.CLOSED)
        res = self.apply(closed)
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["message"], "This posting is closed.")

    def test_cannot_apply_after_referral_deadline(self):
        old = make_posting(self.alumni, Posting.Type.REFERRAL, deadline=date.today() - timedelta(days=1))
        self.assertEqual(self.apply(old).status_code, 400)

    def test_cannot_apply_to_own_posting(self):
        self.assertEqual(self.apply(self.shared, client=client_for(self.alumni)).status_code, 403)

    def test_unknown_or_bad_posting_id(self):
        self.assertEqual(self.client.post("/api/v1/postings/not-a-uuid/apply/").status_code, 404)
        self.assertEqual(self.client.post(f"/api/v1/postings/{self.student.id}/apply/").status_code, 404)

    def test_apply_needs_login(self):
        self.assertEqual(self.apply(self.shared, client=APIClient()).status_code, 401)

    def test_list_shows_only_my_applications(self):
        self.apply(self.shared)
        other = make_user("other@khi.iba.edu.pk", User.Role.STUDENT)
        self.apply(self.referral, client=client_for(other))

        res = self.client.get("/api/v1/applications/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 1)
        self.assertEqual(res.data["results"][0]["posting"]["id"], str(self.shared.id))

        res = self.client.get(f"/api/v1/applications/?posting={self.referral.id}")
        self.assertEqual(res.data["count"], 0)
        self.assertEqual(self.client.get("/api/v1/applications/?status=Nope").status_code, 400)


class SharedStatusTests(TestCase):
    """IC-26 acceptance criteria."""

    def setUp(self):
        self.alumni = make_user("alumni@khi.iba.edu.pk", User.Role.ALUMNI)
        self.student = make_user("student@khi.iba.edu.pk", User.Role.STUDENT)
        self.client = client_for(self.student)
        self.app = Application.objects.create(posting=make_posting(self.alumni), applicant=self.student)
        self.url = f"/api/v1/applications/{self.app.id}/"

    def test_student_can_set_each_status(self):
        for status in ["Interviewing", "Offer", "Rejected", "Applied"]:
            res = self.client.patch(self.url, {"status": status}, format="json")
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.data["status"], status)

    def test_change_is_saved_with_timestamp(self):
        before = self.app.status_updated_at
        self.client.patch(self.url, {"status": "Interviewing"}, format="json")
        self.app.refresh_from_db()
        self.assertEqual(self.app.status, "Interviewing")
        self.assertGreater(self.app.status_updated_at, before)

    def test_invalid_status_rejected(self):
        res = self.client.patch(self.url, {"status": "Hired"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("Applied, Interviewing, Offer or Rejected", res.data["message"])

    def test_only_applicant_can_change(self):
        other = make_user("other@khi.iba.edu.pk", User.Role.STUDENT)
        for user in (other, self.alumni):
            res = client_for(user).patch(self.url, {"status": "Offer"}, format="json")
            self.assertEqual(res.status_code, 403)
        self.app.refresh_from_db()
        self.assertEqual(self.app.status, "Applied")

    def test_student_cannot_change_referral_status(self):
        referral = make_posting(self.alumni, Posting.Type.REFERRAL)
        app = Application.objects.create(posting=referral, applicant=self.student)
        res = self.client.patch(f"/api/v1/applications/{app.id}/", {"status": "Offer"}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_status_change_needs_login(self):
        self.assertEqual(APIClient().patch(self.url, {"status": "Offer"}).status_code, 401)
