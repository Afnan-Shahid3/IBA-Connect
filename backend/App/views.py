from django.contrib.auth import authenticate
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework import generics
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from django.db import IntegrityError, transaction
from datetime import date
from django.core import signing
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.http import urlsafe_base64_decode
from django.db.models import Count

from .serializers import (
    UserSerializer, RegisterSerializer, PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer, ProfileUpdateSerializer,
    PostingSerializer, CompanySerializer,
    PublicAlumniProfileSerializer, PublicUserSerializer, ContactLinksSerializer,
    PostingCreateSerializer, PostingUpdateSerializer, CompanyCreateSerializer,
    ApplicationSerializer, ApplyRequestSerializer, ApplicationStatusSerializer, MyPostingSerializer,
    ManagedApplicationSerializer, ReviewCreateSerializer, ReviewSerializer, CompanyDetailSerializer,
    MyReviewSerializer, ReviewUpdateSerializer,
    WorkExperienceSerializer, WorkExperienceWriteSerializer, CompanyListingSerializer,
)
from .models import User, AlumniProfile, Posting, Company, Application, Review, WorkExperience
from .utils import role_for_graduation_year, find_similar_company
from .emails import send_confirmation_email, send_password_reset_email, send_status_change_email
from .tokens import read_confirmation_token
from .permissions import IsAlumni, IsVerified
import logging
import uuid

logger = logging.getLogger(__name__)


def error(code, message):
    return Response({"code": code, "message": message}, status=code)


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        # Emails are stored lowercase at registration, so match them the same way
        email = str(request.data.get("email", "")).strip().lower()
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

class ContactLinksView(APIView):
    """GET, PATCH or DELETE the alumnus's own contact links (IC-34, IC-35).

    Sharing is off by default. Students and other users only see the links
    while sharing is on (PublicAlumniProfileSerializer hides them otherwise).
    """

    permission_classes = [IsAuthenticated, IsVerified, IsAlumni]

    def get_profile(self, request):
        profile, _ = AlumniProfile.objects.get_or_create(user=request.user)
        return profile

    def get(self, request):
        return Response(ContactLinksSerializer(self.get_profile(request)).data)

    def patch(self, request):
        profile = self.get_profile(request)
        serializer = ContactLinksSerializer(profile, data=request.data, partial=True)
        if not serializer.is_valid():
            # Plain messages for the form, without field names in front
            messages = [str(m) for errors in serializer.errors.values() for m in errors]
            return error(400, " ".join(messages))
        serializer.save()
        message = "Contact links updated."
        if "contactVisible" in request.data:
            message = "Sharing turned on." if profile.contact_visible else "Sharing turned off."
        if serializer.context.get("sharing_turned_off"):
            message = "Sharing turned off because no links are left."
        return Response({"message": message, "contact": ContactLinksSerializer(profile).data})

    def delete(self, request):
        profile = self.get_profile(request)
        profile.whatsapp = ""
        profile.linkedin_url = ""
        profile.contact_visible = False
        profile.save(update_fields=["whatsapp", "linkedin_url", "contact_visible"])
        return Response({"message": "Contact links removed.", "contact": ContactLinksSerializer(profile).data})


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

class MyPostingListView(generics.ListAPIView):
    serializer_class = MyPostingSerializer
    permission_classes = [IsAuthenticated, IsAlumni]
    pagination_class = PostingPagination

    def get_queryset(self):
        params = self.request.query_params
        qs = (
            Posting.objects.filter(created_by=self.request.user)
            .select_related("company")
            .annotate(application_total=Count("applications"))
        )

        status = params.get("status")
        if status:
            if status not in Posting.Status.values:
                raise ValidationError({"status": "Must be Active or Closed."})
            qs = qs.filter(status=status)

        posting_type = params.get("type")
        if posting_type:
            if posting_type not in Posting.Type.values:
                raise ValidationError({"type": "Must be Referral or Shared."})
            qs = qs.filter(type=posting_type)

        return qs.order_by("-created_at", "id")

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


def get_posting(pk):
    posting_id = _parse_uuid(pk)
    if posting_id is None:
        return None
    return Posting.objects.select_related("company").filter(pk=posting_id).first()


class PostingDetailView(APIView):
    """GET, PUT or DELETE /postings/<id>/

    Anyone logged in can view a posting.
    Only the alumnus who created it can edit it (IC-19) or delete it (IC-20).
    Everyone else gets a 403.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        posting = get_posting(pk)
        if posting is None:
            return error(404, "Posting not found.")
        return Response(PostingSerializer(posting).data)

    def put(self, request, pk):
        posting = get_posting(pk)
        if posting is None:
            return error(404, "Posting not found.")
        if posting.created_by_id != request.user.pk:
            return error(403, "You can only edit your own postings.")

        serializer = PostingUpdateSerializer(posting, data=request.data)
        serializer.is_valid(raise_exception=True)
        posting = serializer.save()
        return Response(PostingSerializer(posting).data)

    def delete(self, request, pk):
        posting = get_posting(pk)
        if posting is None:
            return error(404, "Posting not found.")
        if posting.created_by_id != request.user.pk:
            return error(403, "You can only delete your own postings.")

        posting.delete()
        return Response(status=204)


class ClosePostingView(APIView):
    """PATCH /postings/<id>/close/ (IC-20)

    Closing hides the posting from browsing but keeps the record,
    so existing applications are not lost. Only the author can close it.
    """

    def patch(self, request, pk):
        posting = get_posting(pk)
        if posting is None:
            return error(404, "Posting not found.")
        if posting.created_by_id != request.user.pk:
            return error(403, "You can only close your own postings.")

        if posting.status != Posting.Status.CLOSED:
            posting.status = Posting.Status.CLOSED
            posting.save(update_fields=["status"])
        return Response(PostingSerializer(posting).data)


class PublicUserView(generics.RetrieveAPIView):
    """GET /users/<id>/ : someone's public profile.

    IC-37: contact links are only included when the alumnus opted in, and
    only for logged in, confirmed users (no token -> 401).
    """

    serializer_class = PublicUserSerializer
    permission_classes = [IsAuthenticated, IsVerified]
    queryset = User.objects.filter(is_active=True, is_verified=True).select_related(
        "alumni_profile__current_employer"
    )


def _parse_uuid(value):
    try:
        return uuid.UUID(str(value))
    except ValueError:
        return None


class ApplyView(APIView):
    """POST /postings/<id>/apply/ : record an application (IC-25).

    Referral postings take an optional cover note. For Shared postings this
    records that the student went to the company's site to apply.
    Uses the default permissions: logged in and email confirmed.
    """

    def post(self, request, pk):
        posting_id = _parse_uuid(pk)
        posting = Posting.objects.filter(pk=posting_id).first() if posting_id else None
        if posting is None:
            return error(404, "Posting not found.")

        if posting.created_by_id == request.user.pk:
            return error(403, "You can't apply to your own posting.")
        if posting.status == Posting.Status.CLOSED:
            return error(400, "This posting is closed.")
        if posting.type == Posting.Type.REFERRAL and posting.deadline and posting.deadline < date.today():
            return error(400, "The deadline for this posting has passed.")
        if Application.objects.filter(posting=posting, applicant=request.user).exists():
            return error(409, "You have already applied to this posting.")

        serializer = ApplyRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cover_note = ""
        if posting.type == Posting.Type.REFERRAL:
            cover_note = serializer.validated_data["coverNote"].strip()

        try:
            with transaction.atomic():
                application = Application.objects.create(
                    posting=posting, applicant=request.user, cover_note=cover_note
                )
        except IntegrityError:  # two clicks at the same moment
            return error(409, "You have already applied to this posting.")

        return Response(ApplicationSerializer(application).data, status=201)


class MyApplicationListView(generics.ListAPIView):
    """GET /applications/ : the logged in user's own applications.

    Optional filters: ?posting=<id> and ?status=Applied|Interviewing|Offer|Rejected
    """

    serializer_class = ApplicationSerializer
    pagination_class = PostingPagination

    def get_queryset(self):
        qs = Application.objects.filter(applicant=self.request.user).select_related(
            "posting__company"
        )
        params = self.request.query_params

        posting = params.get("posting")
        if posting:
            if _parse_uuid(posting) is None:
                raise ValidationError({"posting": "Must be a valid posting id."})
            qs = qs.filter(posting_id=posting)

        status = params.get("status")
        if status:
            if status not in Application.Status.values:
                raise ValidationError({"status": "Must be Applied, Interviewing, Offer or Rejected."})
            qs = qs.filter(status=status)

        return qs


class ApplicationDetailView(APIView):
    """GET or PATCH /applications/<id>/ (IC-26).

    Only the applicant can see or change it, and only on Shared postings.
    On Referral postings the alumnus who posted it updates the status (IC-27).
    """

    def get_application(self, pk):
        app_id = _parse_uuid(pk)
        if app_id is None:
            return None
        return Application.objects.select_related("posting__company").filter(pk=app_id).first()

    def get(self, request, pk):
        application = self.get_application(pk)
        if application is None:
            return error(404, "Application not found.")
        if application.applicant_id != request.user.pk:
            return error(403, "You can only view your own applications.")
        return Response(ApplicationSerializer(application).data)

    def patch(self, request, pk):
        application = self.get_application(pk)
        if application is None:
            return error(404, "Application not found.")
        if application.applicant_id != request.user.pk:
            return error(403, "Only the applicant can change this status.")
        if application.posting.type == Posting.Type.REFERRAL:
            return error(403, "On Referral postings, the alumnus who posted it updates the status.")

        serializer = ApplicationStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]

        if new_status != application.status:
            application.set_status(new_status)
            application.save(update_fields=["status", "status_updated_at"])

        return Response(ApplicationSerializer(application).data)


class ManageApplicationListView(generics.ListAPIView):
    """GET /applications/manage/ : applications to my Referral postings (IC-27).

    Alumni only. Shared postings are left out because applicants track those
    themselves. Optional filter: ?postingId=<id>
    """

    serializer_class = ManagedApplicationSerializer
    permission_classes = [IsAuthenticated, IsAlumni]
    pagination_class = PostingPagination

    def get_queryset(self):
        qs = Application.objects.filter(
            posting__created_by=self.request.user,
            posting__type=Posting.Type.REFERRAL,
        ).select_related("posting__company", "applicant")

        posting_id = self.request.query_params.get("postingId")
        if posting_id:
            if _parse_uuid(posting_id) is None:
                raise ValidationError({"postingId": "Must be a valid posting id."})
            qs = qs.filter(posting_id=posting_id)

        return qs


class ApplicationStatusView(APIView):
    """PATCH /applications/<id>/status/ (IC-27)

    Allowed for the applicant on Shared postings and for the alumnus who
    made the posting on Referral postings. Status only moves forward
    (Applied > Interviewing > Offer, stages may be skipped), Rejected can come
    from any open stage, and Offer and Rejected are final.
    """

    def patch(self, request, pk):
        app_id = _parse_uuid(pk)
        application = (
            Application.objects.select_related("posting__company", "applicant")
            .filter(pk=app_id).first() if app_id else None
        )
        if application is None:
            return error(404, "Application not found.")

        posting = application.posting
        if posting.type == Posting.Type.SHARED:
            allowed = application.applicant_id == request.user.pk
        else:
            allowed = posting.created_by_id == request.user.pk
        if not allowed:
            return error(403, "You can't update the status of this application.")

        serializer = ApplicationStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]

        problem = application.transition_error(new_status)
        if problem:
            return error(400, problem)

        if new_status != application.status:
            application.set_status(new_status)
            application.save(update_fields=["status", "status_updated_at"])
            # IC-28: only alumni changes on Referral postings send an email
            if posting.type == Posting.Type.REFERRAL:
                notify_status_change(application)

        return Response(ApplicationSerializer(application).data)


def notify_status_change(application):
    """Send the IC-28 email after the save commits; a mail failure never undoes the update."""
    def send():
        try:
            send_status_change_email(application)
        except Exception:
            logger.exception("Status change email failed for application %s", application.pk)

    transaction.on_commit(send)

class ReviewCreateView(APIView):
    """POST /reviews/ : submit a company review (IC-30, FR17).

    Any logged in, confirmed user can review any company (default permissions).
    The reviewer is saved for moderation but not returned (NFR4).
    """

    def post(self, request):
        serializer = ReviewCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        company = Company.objects.filter(pk=data["companyId"]).first()
        if company is None:
            return error(404, "Company not found.")

        review = Review.objects.create(
            company=company,
            reviewer=request.user,
            culture_rating=data["cultureRating"],
            learning_rating=data["learningRating"],
            compensation_rating=data["compensationRating"],
            comment=(data.get("comment") or "").strip() or None,
        )
        return Response(ReviewSerializer(review).data, status=201)

class CompanyDetailView(APIView):
    """GET /companies/<id>/ : company profile page (IC-31, FR18).

    Built fresh from current data on every request, so any company in the
    database has a page without anything being made per company.
    """

    def get(self, request, pk):
        company_id = _parse_uuid(pk)
        company = Company.objects.filter(pk=company_id).first() if company_id else None
        if company is None:
            return error(404, "Company not found.")
        return Response(CompanyDetailSerializer(company).data)


# ---------------------------------------------------------------------------
# IC-32 edit / delete own review.
# Not in the API doc (Deliverable 4); added on purpose as a documented
# deviation. Additive only: no documented endpoint or response changed.
# ---------------------------------------------------------------------------
class MyReviewListView(generics.ListAPIView):
    """GET /reviews/mine/ : the logged in user's own reviews, newest first."""

    serializer_class = MyReviewSerializer
    pagination_class = PostingPagination

    def get_queryset(self):
        return (
            Review.objects.filter(reviewer=self.request.user)
            .select_related("company")
            .order_by("-created_at")
        )


class ReviewDetailView(APIView):
    """GET, PATCH or DELETE /reviews/<id>/ : only the reviewer."""

    def get_own_review(self, request, pk):
        review_id = _parse_uuid(pk)
        review = (
            Review.objects.select_related("company").filter(pk=review_id).first()
            if review_id else None
        )
        if review is None:
            return None, error(404, "Review not found.")
        if review.reviewer_id != request.user.pk:
            return None, error(403, "You can only change your own reviews.")
        return review, None

    def get(self, request, pk):
        review, problem = self.get_own_review(request, pk)
        if problem:
            return problem
        return Response(MyReviewSerializer(review).data)

    def patch(self, request, pk):
        review, problem = self.get_own_review(request, pk)
        if problem:
            return problem

        serializer = ReviewUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        fields = {
            "cultureRating": "culture_rating",
            "learningRating": "learning_rating",
            "compensationRating": "compensation_rating",
        }
        for key, attr in fields.items():
            if key in data:
                setattr(review, attr, data[key])
        if "comment" in data:
            review.comment = (data["comment"] or "").strip() or None

        review.save()
        return Response(MyReviewSerializer(review).data)

    def delete(self, request, pk):
        review, problem = self.get_own_review(request, pk)
        if problem:
            return problem
        review.delete()
        return Response(status=204)

# ---------------------------------------------------------------------------
# IC-36 browse alumni by company: the alumnus's own work history and opt-in
# ---------------------------------------------------------------------------
def _message_from(serializer):
    """Plain messages for forms, without field names in front."""
    messages = []
    for errors in serializer.errors.values():
        messages.extend(str(m) for m in (errors if isinstance(errors, list) else [errors]))
    return " ".join(messages)


def _work_payload(profile):
    return {
        "listedOnCompanyPages": profile.listed_on_company_pages,
        "experiences": WorkExperienceSerializer(
            profile.experiences.select_related("company"), many=True
        ).data,
    }


def _mark_only_current(experience):
    """An alumnus has one current employer; marking one current clears the others."""
    if experience.is_current:
        experience.profile.experiences.exclude(pk=experience.pk).filter(
            is_current=True
        ).update(is_current=False)
    experience.profile.sync_current_employer()


class WorkHistoryView(APIView):
    """GET, POST or PATCH /profile/work/ (alumni only).

    GET   -> {listedOnCompanyPages, experiences}
    POST  {companyId, role, isCurrent} adds a company
    PATCH {listedOnCompanyPages} opts in or out of company pages (off by default)
    """

    permission_classes = [IsAuthenticated, IsVerified, IsAlumni]

    def get_profile(self, request):
        profile, _ = AlumniProfile.objects.get_or_create(user=request.user)
        return profile

    def get(self, request):
        return Response(_work_payload(self.get_profile(request)))

    def post(self, request):
        profile = self.get_profile(request)
        serializer = WorkExperienceWriteSerializer(data=request.data)
        if not serializer.is_valid():
            return error(400, _message_from(serializer))
        data = serializer.validated_data
        company = data["companyId"]

        if profile.experiences.filter(company=company).exists():
            return error(409, f"{company.name} is already in your work history. Edit it instead.")
        try:
            with transaction.atomic():
                experience = WorkExperience.objects.create(
                    profile=profile, company=company,
                    role=data["role"].strip(), is_current=data["isCurrent"],
                )
                _mark_only_current(experience)
        except IntegrityError:  # two clicks at the same moment
            return error(409, f"{company.name} is already in your work history. Edit it instead.")

        return Response(
            {"message": f"{company.name} added.", **_work_payload(profile)}, status=201
        )

    def patch(self, request):
        profile = self.get_profile(request)
        serializer = CompanyListingSerializer(data=request.data)
        if not serializer.is_valid():
            return error(400, "listedOnCompanyPages must be true or false.")
        listed = serializer.validated_data["listedOnCompanyPages"]

        if listed and not profile.experiences.exists():
            return error(400, "Add a company you work or worked at before showing yourself on company pages.")

        profile.listed_on_company_pages = listed
        profile.save(update_fields=["listed_on_company_pages"])
        message = (
            "You now appear on the pages of companies in your work history."
            if listed else "You no longer appear on company pages."
        )
        return Response({"message": message, **_work_payload(profile)})


class WorkExperienceDetailView(APIView):
    """PATCH or DELETE /profile/work/<id>/ : only the alumnus's own entries."""

    permission_classes = [IsAuthenticated, IsVerified, IsAlumni]

    def get_own(self, request, pk):
        exp_id = _parse_uuid(pk)
        experience = (
            WorkExperience.objects.select_related("company", "profile")
            .filter(pk=exp_id, profile__user=request.user).first()
            if exp_id else None
        )
        return experience

    def patch(self, request, pk):
        experience = self.get_own(request, pk)
        if experience is None:
            return error(404, "Work history entry not found.")

        serializer = WorkExperienceWriteSerializer(data=request.data, partial=True)
        if not serializer.is_valid():
            return error(400, _message_from(serializer))
        data = serializer.validated_data

        with transaction.atomic():
            if "role" in data:
                experience.role = data["role"].strip()
            if "isCurrent" in data:
                experience.is_current = data["isCurrent"]
            experience.save(update_fields=["role", "is_current"])
            _mark_only_current(experience)

        return Response({"message": "Work history updated.", **_work_payload(experience.profile)})

    def delete(self, request, pk):
        experience = self.get_own(request, pk)
        if experience is None:
            return error(404, "Work history entry not found.")

        profile = experience.profile
        name = experience.company.name
        with transaction.atomic():
            experience.delete()
            profile.sync_current_employer()
            # Nothing left to list: turn the opt-in off, like removing the last contact link
            if profile.listed_on_company_pages and not profile.experiences.exists():
                profile.listed_on_company_pages = False
                profile.save(update_fields=["listed_on_company_pages"])
                return Response({
                    "message": f"{name} removed. You no longer appear on company pages.",
                    **_work_payload(profile),
                })

        return Response({"message": f"{name} removed.", **_work_payload(profile)})
