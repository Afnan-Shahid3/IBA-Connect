from django.test import TestCase, override_settings
from django.urls import path
from rest_framework.response import Response
from rest_framework.test import APIClient
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
import uuid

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


class LoginEmailCase(TestCase):
    """Emails are saved lowercase, so login must not care how the user types it."""

    def test_login_ignores_email_case_and_spaces(self):
        make_user("zara@khi.iba.edu.pk", User.Role.STUDENT)
        res = APIClient().post(
            "/api/v1/auth/login/",
            {"email": "  Zara@KHI.iba.edu.pk ", "password": "Str0ng!pass123"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["user"]["email"], "zara@khi.iba.edu.pk")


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


# ---------------------------------------------------------------------------
# IC-19 alumni can edit their own posting
# IC-20 alumni can close or delete their own posting
# ---------------------------------------------------------------------------
class PostingOwnerTests(TestCase):
    def setUp(self):
        self.author = make_user("author@khi.iba.edu.pk", User.Role.ALUMNI)
        self.other = make_user("other@khi.iba.edu.pk", User.Role.ALUMNI)
        self.student = make_user("student2@khi.iba.edu.pk", User.Role.STUDENT)
        self.client = client_for(self.author)
        self.posting = make_posting(self.author, Posting.Type.REFERRAL)

    def url(self, posting=None):
        return f"/api/v1/postings/{(posting or self.posting).id}/"

    def edit_body(self, **changes):
        body = {
            "type": "Referral",
            "title": "New title",
            "description": "New description",
            "requirements": "Django",
            "deadline": str(date.today() + timedelta(days=14)),
            "roleType": "fulltime",
            "companyId": str(self.posting.company_id),
        }
        body.update(changes)
        return body

    # IC-19 -----------------------------------------------------------------
    def test_author_can_edit(self):
        res = self.client.put(self.url(), self.edit_body(), format="json")
        self.assertEqual(res.status_code, 200)
        self.posting.refresh_from_db()
        self.assertEqual(self.posting.title, "New title")
        self.assertEqual(self.posting.role_type, "fulltime")

    def test_edit_is_validated(self):
        res = self.client.put(self.url(), self.edit_body(requirements=""), format="json")
        self.assertEqual(res.status_code, 400)
        res = self.client.put(
            self.url(), self.edit_body(deadline=str(date.today() - timedelta(days=1))), format="json"
        )
        self.assertEqual(res.status_code, 400)
        self.posting.refresh_from_db()
        self.assertEqual(self.posting.title, "Referral role")  # nothing saved

    def test_old_past_deadline_can_be_kept(self):
        old = date.today() - timedelta(days=3)
        Posting.objects.filter(pk=self.posting.pk).update(deadline=old)
        res = self.client.put(self.url(), self.edit_body(deadline=str(old)), format="json")
        self.assertEqual(res.status_code, 200)

    def test_type_cannot_be_changed(self):
        res = self.client.put(
            self.url(), self.edit_body(type="Shared", externalUrl="https://x.com"), format="json"
        )
        self.assertEqual(res.status_code, 400)

    def test_other_alumni_cannot_edit(self):
        res = client_for(self.other).put(self.url(), self.edit_body(), format="json")
        self.assertEqual(res.status_code, 403)

    def test_student_cannot_edit(self):
        res = client_for(self.student).put(self.url(), self.edit_body(), format="json")
        self.assertEqual(res.status_code, 403)

    # IC-20 -----------------------------------------------------------------
    def test_author_can_close_and_record_is_kept(self):
        res = self.client.patch(self.url() + "close/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "Closed")
        self.assertTrue(Posting.objects.filter(pk=self.posting.pk).exists())

        browse = self.client.get("/api/v1/postings/")
        ids = [p["id"] for p in browse.data["results"]]
        self.assertNotIn(str(self.posting.id), ids)

        # still viewable by direct link
        self.assertEqual(self.client.get(self.url()).status_code, 200)

    def test_other_alumni_cannot_close(self):
        res = client_for(self.other).patch(self.url() + "close/")
        self.assertEqual(res.status_code, 403)
        self.posting.refresh_from_db()
        self.assertEqual(self.posting.status, "Active")

    def test_author_can_delete(self):
        res = self.client.delete(self.url())
        self.assertEqual(res.status_code, 204)
        self.assertFalse(Posting.objects.filter(pk=self.posting.pk).exists())

    def test_other_alumni_cannot_delete(self):
        res = client_for(self.other).delete(self.url())
        self.assertEqual(res.status_code, 403)
        self.assertTrue(Posting.objects.filter(pk=self.posting.pk).exists())

    def test_unknown_posting(self):
        bad = "/api/v1/postings/not-a-uuid/"
        self.assertEqual(self.client.put(bad, self.edit_body(), format="json").status_code, 404)
        self.assertEqual(self.client.delete(bad).status_code, 404)
        self.assertEqual(self.client.patch(bad + "close/").status_code, 404)


# ---------------------------------------------------------------------------
# IC-27 alumni update applicant status on Referral postings
# ---------------------------------------------------------------------------
class StatusUpdateTests(TestCase):
    def setUp(self):
        self.alumni = make_user("owner@khi.iba.edu.pk", User.Role.ALUMNI)
        self.other_alumni = make_user("other27@khi.iba.edu.pk", User.Role.ALUMNI)
        self.student = make_user("applicant@khi.iba.edu.pk", User.Role.STUDENT)
        self.referral = make_posting(self.alumni, Posting.Type.REFERRAL)
        self.shared = make_posting(self.alumni, Posting.Type.SHARED)
        self.ref_app = Application.objects.create(posting=self.referral, applicant=self.student)
        self.shared_app = Application.objects.create(posting=self.shared, applicant=self.student)

    def patch(self, user, app, status):
        return client_for(user).patch(
            f"/api/v1/applications/{app.id}/status/", {"status": status}, format="json"
        )

    def test_owner_updates_referral_status(self):
        res = self.patch(self.alumni, self.ref_app, "Interviewing")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "Interviewing")
        self.ref_app.refresh_from_db()
        self.assertEqual(self.ref_app.status, "Interviewing")

    def test_applicant_updates_shared_status(self):
        self.assertEqual(self.patch(self.student, self.shared_app, "Offer").status_code, 200)

    def test_wrong_people_get_403(self):
        self.assertEqual(self.patch(self.student, self.ref_app, "Offer").status_code, 403)
        self.assertEqual(self.patch(self.other_alumni, self.ref_app, "Offer").status_code, 403)
        self.assertEqual(self.patch(self.alumni, self.shared_app, "Offer").status_code, 403)

    def test_stages_can_be_skipped(self):
        self.assertEqual(self.patch(self.alumni, self.ref_app, "Offer").status_code, 200)

    def test_backward_move_is_400(self):
        self.patch(self.alumni, self.ref_app, "Interviewing")
        self.assertEqual(self.patch(self.alumni, self.ref_app, "Applied").status_code, 400)

    def test_rejected_from_open_stage(self):
        self.patch(self.alumni, self.ref_app, "Interviewing")
        self.assertEqual(self.patch(self.alumni, self.ref_app, "Rejected").status_code, 200)

    def test_terminal_statuses_are_final(self):
        self.patch(self.alumni, self.ref_app, "Offer")
        self.assertEqual(self.patch(self.alumni, self.ref_app, "Rejected").status_code, 400)
        self.patch(self.student, self.shared_app, "Rejected")
        self.assertEqual(self.patch(self.student, self.shared_app, "Interviewing").status_code, 400)

    def test_unknown_status_and_application(self):
        self.assertEqual(self.patch(self.alumni, self.ref_app, "Hired").status_code, 400)
        res = client_for(self.alumni).patch(
            f"/api/v1/applications/{self.alumni.id}/status/", {"status": "Offer"}, format="json"
        )
        self.assertEqual(res.status_code, 404)


class ManageApplicationsTests(TestCase):
    def setUp(self):
        self.alumni = make_user("owner28@khi.iba.edu.pk", User.Role.ALUMNI)
        self.other = make_user("someone@khi.iba.edu.pk", User.Role.ALUMNI)
        self.student = make_user("stud28@khi.iba.edu.pk", User.Role.STUDENT)
        self.ref1 = make_posting(self.alumni, Posting.Type.REFERRAL)
        self.ref2 = make_posting(self.alumni, Posting.Type.REFERRAL, title="Second")
        shared = make_posting(self.alumni, Posting.Type.SHARED)
        others = make_posting(self.other, Posting.Type.REFERRAL)
        for posting in [self.ref1, self.ref2, shared, others]:
            Application.objects.create(posting=posting, applicant=self.student)
        self.url = "/api/v1/applications/manage/"

    def test_only_my_referral_applications(self):
        res = client_for(self.alumni).get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 2)
        self.assertEqual(res.data["results"][0]["applicant"]["email"], self.student.email)

    def test_filter_by_posting(self):
        res = client_for(self.alumni).get(f"{self.url}?postingId={self.ref1.id}")
        self.assertEqual(res.data["count"], 1)
        self.assertEqual(client_for(self.alumni).get(f"{self.url}?postingId=bad").status_code, 400)

    def test_students_get_403(self):
        self.assertEqual(client_for(self.student).get(self.url).status_code, 403)

    def test_mine_has_can_update(self):
        res = client_for(self.student).get("/api/v1/applications/mine/")
        self.assertEqual(res.status_code, 200)
        flags = {r["posting"]["type"]: r["canUpdate"] for r in res.data["results"]}
        self.assertEqual(flags, {"Referral": False, "Shared": True})


# ---------------------------------------------------------------------------
# IC-28 email the applicant when an alumnus changes a Referral status
# ---------------------------------------------------------------------------
from django.core import mail  # noqa: E402


class StatusEmailTests(TestCase):
    def setUp(self):
        self.alumni = make_user("mailer@khi.iba.edu.pk", User.Role.ALUMNI)
        self.student = make_user("mailee@khi.iba.edu.pk", User.Role.STUDENT)
        self.ref_app = Application.objects.create(
            posting=make_posting(self.alumni, Posting.Type.REFERRAL), applicant=self.student
        )
        self.shared_app = Application.objects.create(
            posting=make_posting(self.alumni, Posting.Type.SHARED), applicant=self.student
        )

    def patch(self, user, app, status):
        with self.captureOnCommitCallbacks(execute=True):
            return client_for(user).patch(
                f"/api/v1/applications/{app.id}/status/", {"status": status}, format="json"
            )

    def test_referral_change_emails_applicant(self):
        self.assertEqual(self.patch(self.alumni, self.ref_app, "Interviewing").status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.student.email])
        self.assertIn("Interviewing", mail.outbox[0].body)

    def test_shared_self_update_sends_nothing(self):
        self.patch(self.student, self.shared_app, "Offer")
        self.assertEqual(len(mail.outbox), 0)

    def test_no_email_when_rejected_or_unchanged(self):
        self.patch(self.alumni, self.ref_app, "Applied")      # same status
        self.patch(self.student, self.ref_app, "Offer")       # 403
        self.patch(self.alumni, self.ref_app, "Offer")
        self.patch(self.alumni, self.ref_app, "Rejected")     # 400, Offer is final
        self.assertEqual(len(mail.outbox), 1)

# ---------------------------------------------------------------------------
# IC-30 submit a company review
# ---------------------------------------------------------------------------
from .models import Review  # noqa: E402


class ReviewTests(TestCase):
    def setUp(self):
        self.student = make_user("reviewer@khi.iba.edu.pk", User.Role.STUDENT)
        self.alumni = make_user("reviewer.alum@khi.iba.edu.pk", User.Role.ALUMNI)
        self.company = Company.objects.create(name="Review Co")
        self.url = "/api/v1/reviews/"

    def body(self, **changes):
        body = {
            "companyId": str(self.company.id),
            "cultureRating": 4,
            "learningRating": 5,
            "compensationRating": 3,
            "comment": "Good mentors.",
        }
        body.update(changes)
        return body

    def post(self, body, user=None):
        return client_for(user or self.student).post(self.url, body, format="json")

    def test_student_and_alumni_can_review(self):
        for user in [self.student, self.alumni]:
            res = self.post(self.body(), user)
            self.assertEqual(res.status_code, 201)
        self.assertEqual(Review.objects.filter(company=self.company).count(), 2)

    def test_response_matches_doc_and_hides_reviewer(self):
        res = self.post(self.body())
        self.assertEqual(
            set(res.data),
            {"id", "companyId", "cultureRating", "learningRating",
             "compensationRating", "comment", "createdAt"},
        )
        self.assertEqual(str(res.data["companyId"]), str(self.company.id))
        # stored internally for moderation
        self.assertEqual(Review.objects.get().reviewer, self.student)

    def test_comment_is_optional(self):
        body = self.body()
        del body["comment"]
        res = self.post(body)
        self.assertEqual(res.status_code, 201)
        self.assertIsNone(res.data["comment"])
        self.assertIsNone(self.post(self.body(comment="   ")).data["comment"])

    def test_missing_rating_is_400(self):
        for field in ["cultureRating", "learningRating", "compensationRating", "companyId"]:
            body = self.body()
            del body[field]
            self.assertEqual(self.post(body).status_code, 400, field)

    def test_rating_out_of_range_is_400(self):
        for value in [0, 6, "abc"]:
            self.assertEqual(self.post(self.body(cultureRating=value)).status_code, 400)
        self.assertEqual(Review.objects.count(), 0)

    def test_unknown_company_is_404(self):
        res = self.post(self.body(companyId=str(self.student.id)))
        self.assertEqual(res.status_code, 404)
        self.assertEqual(self.post(self.body(companyId="not-a-uuid")).status_code, 400)

    def test_same_user_can_review_again(self):
        self.assertEqual(self.post(self.body()).status_code, 201)
        self.assertEqual(self.post(self.body()).status_code, 201)

    def test_needs_login(self):
        self.assertEqual(APIClient().post(self.url, self.body(), format="json").status_code, 401)

# ---------------------------------------------------------------------------
# IC-31 view reviews for a company
# ---------------------------------------------------------------------------
from django.utils import timezone  # noqa: E402


class CompanyDetailTests(TestCase):
    def setUp(self):
        self.user = make_user("viewer@khi.iba.edu.pk", User.Role.STUDENT)
        self.company = Company.objects.create(name="Detail Co", industry="Software")
        self.other = Company.objects.create(name="Other Co")
        now = timezone.now()
        self.old = self.review(self.company, now - timedelta(days=2), "Older")
        self.new = self.review(self.company, now, "Newer")
        self.review(self.other, now, "Not this company")

    def review(self, company, created_at, comment):
        return Review.objects.create(
            company=company, reviewer=self.user, culture_rating=4, learning_rating=5,
            compensation_rating=3, comment=comment, created_at=created_at,
        )

    def get(self, company_id, client=None):
        return (client or client_for(self.user)).get(f"/api/v1/companies/{company_id}/")

    def test_company_with_reviews_newest_first(self):
        res = self.get(self.company.id)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["name"], "Detail Co")
        self.assertEqual(res.data["industry"], "Software")
        self.assertEqual([r["comment"] for r in res.data["reviews"]], ["Newer", "Older"])

    def test_reviews_never_show_the_reviewer(self):
        review = self.get(self.company.id).data["reviews"][0]
        self.assertEqual(
            set(review),
            {"id", "companyId", "cultureRating", "learningRating",
             "compensationRating", "comment", "createdAt"},
        )

    def test_company_without_reviews(self):
        empty = Company.objects.create(name="Empty Co")
        self.assertEqual(self.get(empty.id).data["reviews"], [])

    def test_unknown_company_is_404(self):
        self.assertEqual(self.get(self.user.id).status_code, 404)
        self.assertEqual(self.get("not-a-uuid").status_code, 404)

    def test_needs_login(self):
        self.assertEqual(self.get(self.company.id, client=APIClient()).status_code, 401)


# ---------------------------------------------------------------------------
# IC-32 edit / delete own review
# ---------------------------------------------------------------------------
class OwnReviewTests(TestCase):
    def setUp(self):
        self.owner = make_user("owner32@khi.iba.edu.pk", User.Role.STUDENT)
        self.other = make_user("other32@khi.iba.edu.pk", User.Role.ALUMNI)
        self.company = Company.objects.create(name="Edit Co")
        self.review = Review.objects.create(
            company=self.company, reviewer=self.owner, culture_rating=2,
            learning_rating=3, compensation_rating=4, comment="First try",
        )
        Review.objects.create(
            company=self.company, reviewer=self.other, culture_rating=5,
            learning_rating=5, compensation_rating=5,
        )
        self.url = f"/api/v1/reviews/{self.review.id}/"

    def test_mine_lists_only_my_reviews_with_company(self):
        res = client_for(self.owner).get("/api/v1/reviews/mine/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 1)
        self.assertEqual(res.data["results"][0]["company"]["name"], "Edit Co")

    def test_owner_can_read_and_edit(self):
        client = client_for(self.owner)
        self.assertEqual(client.get(self.url).status_code, 200)
        res = client.patch(self.url, {"cultureRating": 5, "comment": "  Better now  "}, format="json")
        self.assertEqual(res.status_code, 200)
        self.review.refresh_from_db()
        self.assertEqual(self.review.culture_rating, 5)
        self.assertEqual(self.review.learning_rating, 3)  # untouched
        self.assertEqual(self.review.comment, "Better now")

    def test_edit_validation(self):
        client = client_for(self.owner)
        self.assertEqual(client.patch(self.url, {"learningRating": 6}, format="json").status_code, 400)
        res = client.patch(self.url, {"companyId": str(uuid.uuid4())}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_comment_can_be_cleared(self):
        client_for(self.owner).patch(self.url, {"comment": ""}, format="json")
        self.review.refresh_from_db()
        self.assertIsNone(self.review.comment)

    def test_owner_can_delete(self):
        res = client_for(self.owner).delete(self.url)
        self.assertEqual(res.status_code, 204)
        self.assertFalse(Review.objects.filter(pk=self.review.pk).exists())
        # the company page no longer shows it
        company = client_for(self.owner).get(f"/api/v1/companies/{self.company.id}/").data
        self.assertEqual(len(company["reviews"]), 1)

    def test_others_get_403(self):
        client = client_for(self.other)
        self.assertEqual(client.get(self.url).status_code, 403)
        self.assertEqual(client.patch(self.url, {"cultureRating": 1}, format="json").status_code, 403)
        self.assertEqual(client.delete(self.url).status_code, 403)
        self.assertTrue(Review.objects.filter(pk=self.review.pk).exists())

    def test_unknown_review_is_404(self):
        client = client_for(self.owner)
        self.assertEqual(client.delete(f"/api/v1/reviews/{uuid.uuid4()}/").status_code, 404)
        self.assertEqual(client.get("/api/v1/reviews/not-a-uuid/").status_code, 404)

    def test_needs_login(self):
        self.assertEqual(APIClient().get("/api/v1/reviews/mine/").status_code, 401)


# ---------------------------------------------------------------------------
# IC-33 average rating on the company page
# ---------------------------------------------------------------------------
class AverageRatingTests(TestCase):
    def setUp(self):
        self.user = make_user("avg@khi.iba.edu.pk", User.Role.STUDENT)
        self.company = Company.objects.create(name="Average Co")
        self.client = client_for(self.user)

    def add(self, culture, learning, compensation):
        return Review.objects.create(
            company=self.company, reviewer=self.user, culture_rating=culture,
            learning_rating=learning, compensation_rating=compensation,
        )

    def averages(self):
        return self.client.get(f"/api/v1/companies/{self.company.id}/").data["averageRatings"]

    def test_averages_rounded_to_one_decimal(self):
        self.add(4, 2, 5)
        self.add(5, 3, 5)
        self.add(5, 3, 4)
        # culture 14/3 = 4.67, learning 8/3 = 2.67, compensation 14/3 = 4.67
        self.assertEqual(self.averages(), {"culture": 4.7, "learning": 2.7, "compensation": 4.7})

    def test_no_reviews_gives_null(self):
        self.assertEqual(self.averages(), {"culture": None, "learning": None, "compensation": None})

    def test_only_this_company_counts(self):
        self.add(2, 2, 2)
        other = Company.objects.create(name="Elsewhere")
        Review.objects.create(company=other, reviewer=self.user, culture_rating=5,
                              learning_rating=5, compensation_rating=5)
        self.assertEqual(self.averages()["culture"], 2.0)

    def test_updates_after_edit_and_delete(self):
        review = self.add(1, 1, 1)
        self.add(5, 5, 5)
        self.client.patch(f"/api/v1/reviews/{review.id}/", {"cultureRating": 3}, format="json")
        self.assertEqual(self.averages()["culture"], 4.0)
        self.client.delete(f"/api/v1/reviews/{review.id}/")
        self.assertEqual(self.averages(), {"culture": 5.0, "learning": 5.0, "compensation": 5.0})

# ---------------------------------------------------------------------------
# IC-34 alumni opt in to share contact links, IC-35 edit or remove them
# ---------------------------------------------------------------------------
from .models import AlumniProfile  # noqa: E402


class ContactLinksTests(TestCase):
    url = "/api/v1/profile/contact/"

    def setUp(self):
        self.alumni = make_user("alumni@khi.iba.edu.pk", User.Role.ALUMNI)
        self.student = make_user("student@khi.iba.edu.pk", User.Role.STUDENT)
        self.client = client_for(self.alumni)

    def public_profile(self):
        res = client_for(self.student).get(f"/api/v1/users/{self.alumni.id}/")
        return res.data["alumniProfile"]

    # IC-34
    def test_sharing_is_off_by_default(self):
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data, {"contactVisible": False, "whatsapp": "", "linkedinUrl": ""})

    def test_add_links_and_opt_in(self):
        res = self.client.patch(self.url, {
            "whatsapp": "+92 300 1234567",
            "linkedinUrl": "linkedin.com/in/zainab-fasih",
            "contactVisible": True,
        }, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["contact"], {
            "contactVisible": True,
            "whatsapp": "+923001234567",
            "linkedinUrl": "https://linkedin.com/in/zainab-fasih",
        })
        profile = self.public_profile()
        self.assertEqual(profile["whatsapp"], "+923001234567")
        self.assertEqual(profile["linkedinUrl"], "https://linkedin.com/in/zainab-fasih")

    def test_whatsapp_formats_accepted(self):
        for value in ["03001234567", "0300-1234567", "https://wa.me/923001234567", "+923001234567"]:
            res = self.client.patch(self.url, {"whatsapp": value}, format="json")
            self.assertEqual(res.status_code, 200, value)
            self.assertEqual(res.data["contact"]["whatsapp"], "+923001234567", value)

    def test_links_are_validated(self):
        for body in [{"whatsapp": "12345"}, {"whatsapp": "call me"},
                     {"linkedinUrl": "https://facebook.com/in/me"},
                     {"linkedinUrl": "https://linkedin.com/company/acme"}]:
            res = self.client.patch(self.url, body, format="json")
            self.assertEqual(res.status_code, 400, body)
            self.assertTrue(res.data["message"].startswith("Enter "), res.data["message"])

    def test_links_hidden_until_opted_in(self):
        self.client.patch(self.url, {"linkedinUrl": "https://www.linkedin.com/in/me"}, format="json")
        profile = self.public_profile()
        self.assertFalse(profile["contactVisible"])
        self.assertIsNone(profile["linkedinUrl"])

    def test_cannot_opt_in_without_a_link(self):
        res = self.client.patch(self.url, {"contactVisible": True}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["message"], "Add a WhatsApp number or LinkedIn link before turning on sharing.")

    def test_students_cannot_use_it(self):
        self.assertEqual(client_for(self.student).get(self.url).status_code, 403)
        self.assertEqual(client_for(self.student).patch(self.url, {"whatsapp": "+923001234567"}, format="json").status_code, 403)

    def test_needs_login(self):
        self.assertEqual(APIClient().get(self.url).status_code, 401)

    def test_creates_profile_if_missing(self):
        AlumniProfile.objects.filter(user=self.alumni).delete()
        self.assertEqual(self.client.get(self.url).status_code, 200)

    # IC-35
    def share(self):
        self.client.patch(self.url, {
            "whatsapp": "+923001234567", "linkedinUrl": "https://www.linkedin.com/in/me",
            "contactVisible": True,
        }, format="json")

    def test_edit_a_link(self):
        self.share()
        res = self.client.patch(self.url, {"linkedinUrl": "https://www.linkedin.com/in/new-name"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(self.public_profile()["linkedinUrl"], "https://www.linkedin.com/in/new-name")

    def test_remove_one_link(self):
        self.share()
        res = self.client.patch(self.url, {"whatsapp": ""}, format="json")
        self.assertEqual(res.data["contact"]["whatsapp"], "")
        self.assertTrue(res.data["contact"]["contactVisible"])
        self.assertIsNone(self.public_profile()["whatsapp"])

    def test_removing_last_link_turns_sharing_off(self):
        self.share()
        res = self.client.patch(self.url, {"whatsapp": "", "linkedinUrl": ""}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data["contact"]["contactVisible"])
        self.assertIn("Sharing turned off", res.data["message"])

    def test_turning_off_sharing_hides_links_immediately(self):
        self.share()
        self.assertEqual(self.public_profile()["whatsapp"], "+923001234567")
        res = self.client.patch(self.url, {"contactVisible": False}, format="json")
        self.assertEqual(res.data["message"], "Sharing turned off.")
        profile = self.public_profile()
        self.assertIsNone(profile["whatsapp"])
        self.assertIsNone(profile["linkedinUrl"])
        # links are kept for when they turn sharing back on
        self.assertEqual(self.client.get(self.url).data["whatsapp"], "+923001234567")

    def test_remove_all_links(self):
        self.share()
        res = self.client.delete(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["contact"], {"contactVisible": False, "whatsapp": "", "linkedinUrl": ""})
        self.assertIsNone(self.public_profile()["linkedinUrl"])

    def test_null_removes_a_link(self):
        self.share()
        res = self.client.patch(self.url, {"whatsapp": None}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["contact"]["whatsapp"], "")

    def test_number_needs_a_country_code(self):
        res = self.client.patch(self.url, {"whatsapp": "3001234567"}, format="json")
        self.assertEqual(res.status_code, 400)
        for value in ["923001234567", "0092 300 1234567"]:
            res = self.client.patch(self.url, {"whatsapp": value}, format="json")
            self.assertEqual(res.status_code, 200, value)
            self.assertEqual(res.data["contact"]["whatsapp"], "+923001234567", value)

    def test_api_document_path_works(self):
        res = self.client.patch("/api/v1/alumni-profile/me/", {"linkedinUrl": "https://www.linkedin.com/in/me"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(self.client.get(self.url).data["linkedinUrl"], "https://www.linkedin.com/in/me")


# ---------------------------------------------------------------------------
# IC-36 browse alumni by company
# ---------------------------------------------------------------------------
from .models import WorkExperience  # noqa: E402


class WorkHistoryTests(TestCase):
    url = "/api/v1/profile/work/"

    def setUp(self):
        self.alumni = make_user("alumni@khi.iba.edu.pk", User.Role.ALUMNI)
        self.student = make_user("student@khi.iba.edu.pk", User.Role.STUDENT)
        self.client = client_for(self.alumni)
        self.acme = Company.objects.create(name="Acme")
        self.globex = Company.objects.create(name="Globex")

    def add(self, company, role="Analyst", current=False):
        return self.client.post(
            self.url, {"companyId": str(company.id), "role": role, "isCurrent": current}, format="json"
        )

    def test_listing_is_off_by_default(self):
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data, {"listedOnCompanyPages": False, "experiences": []})

    def test_add_a_company(self):
        res = self.add(self.acme, "  Data Analyst ", current=True)
        self.assertEqual(res.status_code, 201)
        exp = res.data["experiences"][0]
        self.assertEqual(exp["company"]["name"], "Acme")
        self.assertEqual(exp["role"], "Data Analyst")
        self.assertTrue(exp["isCurrent"])

    def test_role_and_company_are_required(self):
        res = self.client.post(self.url, {"companyId": str(self.acme.id), "role": " "}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["message"], "Enter your role at this company.")
        res = self.client.post(self.url, {"companyId": str(uuid.uuid4()), "role": "X"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["message"], "Company not found.")

    def test_same_company_twice_is_409(self):
        self.add(self.acme)
        self.assertEqual(self.add(self.acme, "Manager").status_code, 409)

    def test_only_one_current_employer(self):
        self.add(self.acme, current=True)
        res = self.add(self.globex, current=True)
        current = {e["company"]["name"]: e["isCurrent"] for e in res.data["experiences"]}
        self.assertEqual(current, {"Acme": False, "Globex": True})
        profile = AlumniProfile.objects.get(user=self.alumni)
        self.assertEqual(profile.current_employer, self.globex)

    def test_edit_and_remove(self):
        exp_id = self.add(self.acme, current=True).data["experiences"][0]["id"]
        res = self.client.patch(f"{self.url}{exp_id}/", {"role": "Manager", "isCurrent": False}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["experiences"][0]["role"], "Manager")
        self.assertIsNone(AlumniProfile.objects.get(user=self.alumni).current_employer)
        res = self.client.patch(f"{self.url}{exp_id}/", {"companyId": str(self.globex.id)}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.client.delete(f"{self.url}{exp_id}/").status_code, 200)
        self.assertEqual(self.client.get(self.url).data["experiences"], [])

    def test_cannot_touch_someone_elses_entry(self):
        exp_id = self.add(self.acme).data["experiences"][0]["id"]
        other = client_for(make_user("other@khi.iba.edu.pk", User.Role.ALUMNI))
        self.assertEqual(other.delete(f"{self.url}{exp_id}/").status_code, 404)
        self.assertEqual(other.patch(f"{self.url}{exp_id}/", {"role": "X"}, format="json").status_code, 404)

    def test_opt_in_needs_a_company(self):
        res = self.client.patch(self.url, {"listedOnCompanyPages": True}, format="json")
        self.assertEqual(res.status_code, 400)
        self.add(self.acme)
        res = self.client.patch(self.url, {"listedOnCompanyPages": True}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["listedOnCompanyPages"])

    def test_removing_last_company_turns_listing_off(self):
        exp_id = self.add(self.acme).data["experiences"][0]["id"]
        self.client.patch(self.url, {"listedOnCompanyPages": True}, format="json")
        res = self.client.delete(f"{self.url}{exp_id}/")
        self.assertFalse(res.data["listedOnCompanyPages"])
        self.assertIn("no longer appear", res.data["message"])

    def test_students_and_logged_out_users_cannot_use_it(self):
        self.assertEqual(client_for(self.student).get(self.url).status_code, 403)
        self.assertEqual(APIClient().get(self.url).status_code, 401)


class CompanyAlumniTests(TestCase):
    """IC-36 company page lists opted-in alumni; IC-37 their contact links."""

    def setUp(self):
        self.company = Company.objects.create(name="Acme")
        self.student = make_user("student@khi.iba.edu.pk", User.Role.STUDENT)
        self.current = self.alum("current@khi.iba.edu.pk", "Sara", 2021, "Engineer", True)
        self.former = self.alum("former@khi.iba.edu.pk", "Ali", 2019, "Intern", False)
        self.hidden = self.alum("hidden@khi.iba.edu.pk", "Hidden", 2020, "Analyst", True, listed=False)

    def alum(self, email, name, year, role, current, listed=True):
        user = make_user(email, User.Role.ALUMNI)
        user.full_name, user.graduation_year = name, year
        user.save()
        profile = AlumniProfile.objects.create(user=user, listed_on_company_pages=listed)
        WorkExperience.objects.create(profile=profile, company=self.company, role=role, is_current=current)
        return user

    def alumni(self, client=None):
        res = (client or client_for(self.student)).get(f"/api/v1/companies/{self.company.id}/")
        self.assertEqual(res.status_code, 200)
        return res.data["alumni"]

    def test_lists_current_and_former_alumni_who_opted_in(self):
        alumni = self.alumni()
        self.assertEqual([a["name"] for a in alumni], ["Sara", "Ali"])  # current first
        self.assertEqual(
            {k: alumni[0][k] for k in ("name", "role", "graduationYear", "isCurrent")},
            {"name": "Sara", "role": "Engineer", "graduationYear": 2021, "isCurrent": True},
        )
        self.assertFalse(alumni[1]["isCurrent"])

    def test_alumni_who_did_not_opt_in_are_hidden(self):
        self.assertNotIn("Hidden", [a["name"] for a in self.alumni()])

    def test_other_companies_alumni_are_not_listed(self):
        other = Company.objects.create(name="Other")
        res = client_for(self.student).get(f"/api/v1/companies/{other.id}/")
        self.assertEqual(res.data["alumni"], [])

    def test_no_email_is_exposed(self):
        self.assertEqual(
            set(self.alumni()[0]), {"userId", "name", "role", "graduationYear", "isCurrent", "contact"}
        )

    # IC-37
    def share(self, user, **links):
        profile = user.alumni_profile
        profile.whatsapp = links.get("whatsapp", "")
        profile.linkedin_url = links.get("linkedin", "")
        profile.contact_visible = links.get("visible", True)
        profile.save()

    def test_student_sees_links_of_alumni_who_share_them(self):
        self.share(self.current, whatsapp="+923001234567", linkedin="https://www.linkedin.com/in/sara")
        self.share(self.former, linkedin="https://www.linkedin.com/in/ali", visible=False)
        sara, ali = self.alumni()
        self.assertEqual(sara["contact"], {
            "whatsapp": "+923001234567", "linkedinUrl": "https://www.linkedin.com/in/sara",
        })
        self.assertIsNone(ali["contact"])  # has a link but did not opt in

    def test_public_profile_shows_links_to_logged_in_student(self):
        self.share(self.current, linkedin="https://www.linkedin.com/in/sara")
        res = client_for(self.student).get(f"/api/v1/users/{self.current.id}/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["alumniProfile"]["linkedinUrl"], "https://www.linkedin.com/in/sara")

    def test_logged_out_users_cannot_see_links(self):
        self.share(self.current, linkedin="https://www.linkedin.com/in/sara")
        self.assertEqual(APIClient().get(f"/api/v1/users/{self.current.id}/").status_code, 401)
        self.assertEqual(APIClient().get(f"/api/v1/companies/{self.company.id}/").status_code, 401)

    def test_unconfirmed_users_cannot_see_links(self):
        self.share(self.current, linkedin="https://www.linkedin.com/in/sara")
        unconfirmed = make_user("new@khi.iba.edu.pk", User.Role.STUDENT, verified=False)
        res = client_for(unconfirmed).get(f"/api/v1/users/{self.current.id}/")
        self.assertEqual(res.status_code, 403)
