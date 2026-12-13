import re
from rest_framework import serializers
from datetime import date

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Avg

from .models import Application, User, Company, Posting, AlumniProfile, Review, WorkExperience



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

class ProfileUpdateSerializer(serializers.ModelSerializer):
    """Fields a user may change on their own profile (IC-13).

    Email, role and graduation year are locked: role comes from the
    graduation year, so letting users edit the year would let a student
    turn themselves into an alumnus.
    """

    LOCKED_FIELDS = {"email", "role", "graduationYear", "id", "isConfirmed"}

    # CharField trims spaces, so "   " counts as blank.
    name = serializers.CharField(
        source="full_name", max_length=150,
        error_messages={"blank": "Name can't be empty."},
    )
    program = serializers.CharField(
        max_length=100, error_messages={"blank": "Program can't be empty."},
    )

    class Meta:
        model = User
        fields = ["name", "program"]

    def validate(self, attrs):
        locked = self.LOCKED_FIELDS & set(self.initial_data)
        if locked:
            raise serializers.ValidationError(
                f"These fields can't be changed: {', '.join(sorted(locked))}."
            )
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True)



class CompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = ["id", "name", "industry"]


class PostingSerializer(serializers.ModelSerializer):
    company = CompanySerializer(read_only=True)
    roleType = serializers.CharField(source="role_type", read_only=True)
    externalUrl = serializers.URLField(source="external_url", read_only=True)
    createdBy = serializers.UUIDField(source="created_by_id", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Posting
        fields = [
            "id", "type", "title", "description", "requirements", "deadline",
            "externalUrl", "roleType", "status", "company", "createdBy", "createdAt",
        ]
        read_only_fields = fields

class PublicAlumniProfileSerializer(serializers.ModelSerializer):
    currentEmployer = serializers.SerializerMethodField()
    contactVisible = serializers.BooleanField(source="contact_visible", read_only=True)
    whatsapp = serializers.SerializerMethodField()
    linkedinUrl = serializers.SerializerMethodField()

    class Meta:
        model = AlumniProfile
        fields = ["currentEmployer", "contactVisible", "whatsapp", "linkedinUrl"]

    def get_currentEmployer(self, obj):
        c = obj.current_employer
        return {"id": str(c.id), "name": c.name} if c else None

    # Contact details are only shared when the alumnus has opted in
    def get_whatsapp(self, obj):
        return (obj.whatsapp or None) if obj.contact_visible else None

    def get_linkedinUrl(self, obj):
        return (obj.linkedin_url or None) if obj.contact_visible else None


class PublicUserSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="full_name", read_only=True)
    graduationYear = serializers.IntegerField(source="graduation_year", read_only=True)
    role = serializers.CharField(source="get_role_display", read_only=True)
    alumniProfile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "name", "program", "graduationYear", "role", "alumniProfile"]

    def get_alumniProfile(self, obj):
        if obj.role != User.Role.ALUMNI:
            return None
        profile = getattr(obj, "alumni_profile", None)
        return PublicAlumniProfileSerializer(profile).data if profile else None


class PostingCreateSerializer(serializers.ModelSerializer):
    roleType = serializers.ChoiceField(choices=Posting.RoleType.choices, source="role_type")
    externalUrl = serializers.URLField(
        source="external_url", required=False, allow_null=True, allow_blank=True
    )
    companyId = serializers.UUIDField()

    class Meta:
        model = Posting
        fields = [
            "type", "title", "description", "requirements", "deadline",
            "externalUrl", "roleType", "companyId",
        ]

    def validate_companyId(self, value):
        try:
            return Company.objects.get(pk=value)
        except Company.DoesNotExist:
            raise serializers.ValidationError("Company not found.")

    def validate(self, attrs):
        if attrs["type"] == Posting.Type.REFERRAL:
            errors = {}
            if not (attrs.get("requirements") or "").strip():
                errors["requirements"] = "Required for Referral postings."
            deadline = attrs.get("deadline")
            if not deadline:
                errors["deadline"] = "Required for Referral postings."
            # When editing (IC-19), keeping the old deadline is fine even if it passed
            elif deadline < date.today() and deadline != getattr(self.instance, "deadline", None):
                errors["deadline"] = "Deadline cannot be in the past."
            if errors:
                raise serializers.ValidationError(errors)
            attrs["external_url"] = None  # not used by Referral postings
        else:
            if not (attrs.get("external_url") or "").strip():
                raise serializers.ValidationError({"externalUrl": "Required for Shared postings."})
            attrs["requirements"] = None  # not used by Shared postings
            attrs["deadline"] = None
        return attrs

    def create(self, validated_data):
        validated_data["company"] = validated_data.pop("companyId")
        return super().create(validated_data)


class PostingUpdateSerializer(PostingCreateSerializer):
    """Edit an existing posting (IC-19).

    Same fields and checks as creating one, except:
    - the type (Referral/Shared) can't be changed, since applications are
      already tracked based on it
    - an old deadline that is already in the past can be kept as it is
    """

    def validate(self, attrs):
        posting = self.instance
        if attrs.get("type", posting.type) != posting.type:
            raise serializers.ValidationError({"type": "Posting type can't be changed."})
        attrs["type"] = posting.type

        return super().validate(attrs)

    def update(self, instance, validated_data):
        validated_data["company"] = validated_data.pop("companyId")
        return super(PostingCreateSerializer, self).update(instance, validated_data)


class CompanyCreateSerializer(serializers.ModelSerializer):
    name = serializers.CharField(max_length=200)
    industry = serializers.CharField(
        max_length=100, required=False, allow_null=True, allow_blank=True
    )

    class Meta:
        model = Company
        fields = ["id", "name", "industry"]
        read_only_fields = ["id"]


class ApplicationPostingSerializer(serializers.ModelSerializer):
    company = serializers.CharField(source="company.name", read_only=True)

    class Meta:
        model = Posting
        fields = ["id", "title", "type", "status", "company"]
        read_only_fields = fields


class ApplicationSerializer(serializers.ModelSerializer):
    posting = ApplicationPostingSerializer(read_only=True)
    coverNote = serializers.CharField(source="cover_note", read_only=True)
    trackedBy = serializers.CharField(source="tracked_by", read_only=True)
    appliedAt = serializers.DateTimeField(source="created_at", read_only=True)
    statusUpdatedAt = serializers.DateTimeField(source="status_updated_at", read_only=True)
    # The applicant only updates the status themselves on Shared postings
    canUpdate = serializers.SerializerMethodField()

    class Meta:
        model = Application
        fields = ["id", "posting", "status", "coverNote", "trackedBy", "canUpdate",
                  "appliedAt", "statusUpdatedAt"]
        read_only_fields = fields

    def get_canUpdate(self, obj):
        return obj.posting.type == Posting.Type.SHARED


class ApplicantSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="full_name", read_only=True)
    graduationYear = serializers.IntegerField(source="graduation_year", read_only=True)

    class Meta:
        model = User
        fields = ["id", "name", "email", "program", "graduationYear"]
        read_only_fields = fields


class ManagedApplicationSerializer(serializers.ModelSerializer):
    """An application to one of the alumnus's own Referral postings (IC-27)."""

    posting = ApplicationPostingSerializer(read_only=True)
    applicant = ApplicantSerializer(read_only=True)
    coverNote = serializers.CharField(source="cover_note", read_only=True)
    appliedAt = serializers.DateTimeField(source="created_at", read_only=True)
    statusUpdatedAt = serializers.DateTimeField(source="status_updated_at", read_only=True)

    class Meta:
        model = Application
        fields = ["id", "posting", "applicant", "status", "coverNote", "appliedAt", "statusUpdatedAt"]
        read_only_fields = fields


class ApplyRequestSerializer(serializers.Serializer):
    coverNote = serializers.CharField(
        max_length=1000, required=False, allow_blank=True, default=""
    )


class ApplicationStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=Application.Status.choices,
        error_messages={"invalid_choice": "Status must be Applied, Interviewing, Offer or Rejected."},
    )

class MyPostingSerializer(serializers.ModelSerializer):
    roleType = serializers.CharField(source="role_type", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    company = serializers.SerializerMethodField()
    applicationCount = serializers.SerializerMethodField()

    class Meta:
        model = Posting
        fields = ["id", "type", "title", "roleType", "status", "deadline",
                  "company", "applicationCount", "createdAt"]

    def get_company(self, obj):
        return {"id": obj.company_id, "name": obj.company.name}

    def get_applicationCount(self, obj):
        # Referral only; Shared applications are self-tracked, so null
        return obj.application_total if obj.type == Posting.Type.REFERRAL else None


class ReviewCreateSerializer(serializers.Serializer):
    """Request body for POST /reviews/ (IC-30)."""

    companyId = serializers.UUIDField()
    cultureRating = serializers.IntegerField(min_value=1, max_value=5)
    learningRating = serializers.IntegerField(min_value=1, max_value=5)
    compensationRating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(
        max_length=2000, required=False, allow_blank=True, allow_null=True
    )


class ReviewSerializer(serializers.ModelSerializer):
    """A review as the API returns it. Never includes the reviewer (NFR4)."""

    companyId = serializers.UUIDField(source="company_id", read_only=True)
    cultureRating = serializers.IntegerField(source="culture_rating", read_only=True)
    learningRating = serializers.IntegerField(source="learning_rating", read_only=True)
    compensationRating = serializers.IntegerField(source="compensation_rating", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Review
        fields = ["id", "companyId", "cultureRating", "learningRating",
                  "compensationRating", "comment", "createdAt"]
        read_only_fields = fields

class CompanyDetailSerializer(serializers.ModelSerializer):
    """GET /companies/{id}/ : the company profile page (FR18).

    IC-31 reviews, IC-33 averageRatings, IC-36 alumni (with IC-37 contact links).
    """

    averageRatings = serializers.SerializerMethodField()
    reviews = serializers.SerializerMethodField()
    alumni = serializers.SerializerMethodField()

    class Meta:
        model = Company
        fields = ["id", "name", "industry", "averageRatings", "reviews", "alumni"]

    def get_alumni(self, obj):
        # IC-36: only alumni who opted in to company pages, current staff first
        experiences = (
            WorkExperience.objects.filter(
                company=obj,
                profile__listed_on_company_pages=True,
                profile__user__role=User.Role.ALUMNI,
                profile__user__is_active=True,
                profile__user__is_verified=True,
            )
            .select_related("profile__user")
            .order_by("-is_current", "-profile__user__graduation_year", "profile__user__full_name")
        )
        return CompanyAlumnusSerializer(experiences, many=True).data

    def get_averageRatings(self, obj):
        # Calculated fresh on every request, so new, edited or deleted reviews
        # show up straight away. null when the company has no reviews yet.
        averages = obj.reviews.aggregate(
            culture=Avg("culture_rating"),
            learning=Avg("learning_rating"),
            compensation=Avg("compensation_rating"),
        )
        return {key: None if value is None else round(value, 1) for key, value in averages.items()}

    def get_reviews(self, obj):
        # Newest first; ReviewSerializer never includes the reviewer (NFR4)
        return ReviewSerializer(obj.reviews.order_by("-created_at"), many=True).data

class MyReviewSerializer(ReviewSerializer):
    """The owner's view of their own review (IC-32): same fields plus the company name."""

    company = serializers.SerializerMethodField()

    class Meta(ReviewSerializer.Meta):
        fields = ReviewSerializer.Meta.fields + ["company"]
        read_only_fields = fields

    def get_company(self, obj):
        return {"id": obj.company_id, "name": obj.company.name}


class ReviewUpdateSerializer(serializers.Serializer):
    """PATCH /reviews/{id}/ (IC-32). Every field is optional; the company can't change."""

    cultureRating = serializers.IntegerField(min_value=1, max_value=5, required=False)
    learningRating = serializers.IntegerField(min_value=1, max_value=5, required=False)
    compensationRating = serializers.IntegerField(min_value=1, max_value=5, required=False)
    comment = serializers.CharField(
        max_length=2000, required=False, allow_blank=True, allow_null=True
    )

    def validate(self, attrs):
        if "companyId" in self.initial_data:
            raise serializers.ValidationError({"companyId": "The company of a review can't be changed."})
        return attrs

# ---------------------------------------------------------------------------
# IC-34, IC-35: alumni contact links (owner's own view and edits)
# ---------------------------------------------------------------------------
_LINKEDIN_RE = re.compile(r"^https://([a-z]{2,3}\.)?linkedin\.com/in/[A-Za-z0-9\-_%]+/?$", re.I)


def normalize_whatsapp(value):
    """Accept +92 300 1234567, 0300-1234567 or a wa.me link; store as +923001234567."""
    value = (value or "").strip()
    if not value:
        return ""
    wa_link = re.match(r"^(https?://)?(wa\.me|api\.whatsapp\.com/send\?phone=)/?\+?(\d+)", value, re.I)
    if wa_link:
        value = "+" + wa_link.group(3)  # wa.me numbers always include the country code
    digits = re.sub(r"[\s\-().]", "", value)
    if digits.startswith("00"):  # international prefix, e.g. 0092...
        digits = "+" + digits[2:]
    elif re.fullmatch(r"0\d{10}", digits):  # Pakistani local format, e.g. 03001234567
        digits = "+92" + digits[1:]
    elif re.fullmatch(r"92\d{10}", digits):  # Pakistani number typed without the +
        digits = "+" + digits
    # Without a leading + we can't know the country, so "3001234567" is refused
    if not re.fullmatch(r"\+\d{10,15}", digits):
        raise serializers.ValidationError(
            "Enter a WhatsApp number with country code, like +92 300 1234567."
        )
    return digits


def normalize_linkedin(value):
    value = (value or "").strip()
    if not value:
        return ""
    if not value.lower().startswith(("http://", "https://")):
        value = "https://" + value
    value = re.sub(r"^http://", "https://", value, flags=re.I)
    if not _LINKEDIN_RE.match(value):
        raise serializers.ValidationError(
            "Enter your LinkedIn profile link, like https://www.linkedin.com/in/your-name."
        )
    return value


class ContactLinksSerializer(serializers.ModelSerializer):
    """What the alumnus sees and edits on their own profile.

    Empty string removes a link. Sharing needs at least one link.
    """

    contactVisible = serializers.BooleanField(source="contact_visible", required=False)
    # null is accepted like "" (the API document allows null to clear a link)
    whatsapp = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=100)
    linkedinUrl = serializers.CharField(
        source="linkedin_url", required=False, allow_blank=True, allow_null=True, max_length=200
    )

    class Meta:
        model = AlumniProfile
        fields = ["contactVisible", "whatsapp", "linkedinUrl"]

    def validate_whatsapp(self, value):
        return normalize_whatsapp(value)

    def validate_linkedinUrl(self, value):
        return normalize_linkedin(value)

    def validate(self, attrs):
        profile = self.instance
        whatsapp = attrs.get("whatsapp", profile.whatsapp)
        linkedin = attrs.get("linkedin_url", profile.linkedin_url)
        visible = attrs.get("contact_visible", profile.contact_visible)
        has_link = bool(whatsapp or linkedin)

        if visible and not has_link:
            if "contact_visible" in attrs:  # they are turning sharing on
                raise serializers.ValidationError(
                    "Add a WhatsApp number or LinkedIn link before turning on sharing."
                )
            # they removed the last link while sharing: nothing left to share
            attrs["contact_visible"] = False
            self.context["sharing_turned_off"] = True
        return attrs


# ---------------------------------------------------------------------------
# IC-36 browse alumni by company, IC-37 students view alumni contact links
# ---------------------------------------------------------------------------
def visible_contact_links(profile):
    """IC-37: the alumnus's links, or None unless they opted in to sharing.

    Only ever called for logged in, confirmed users (the views require it).
    """
    if not profile.contact_visible:
        return None
    links = {"whatsapp": profile.whatsapp or None, "linkedinUrl": profile.linkedin_url or None}
    return links if any(links.values()) else None


class CompanyAlumnusSerializer(serializers.ModelSerializer):
    """One alumnus on a company page: name, role and graduation year (IC-36)."""

    userId = serializers.UUIDField(source="profile.user.id", read_only=True)
    name = serializers.CharField(source="profile.user.full_name", read_only=True)
    graduationYear = serializers.IntegerField(source="profile.user.graduation_year", read_only=True)
    isCurrent = serializers.BooleanField(source="is_current", read_only=True)
    contact = serializers.SerializerMethodField()

    class Meta:
        model = WorkExperience
        fields = ["userId", "name", "role", "graduationYear", "isCurrent", "contact"]
        read_only_fields = fields

    def get_contact(self, obj):
        return visible_contact_links(obj.profile)


class WorkExperienceSerializer(serializers.ModelSerializer):
    """The alumnus's own work history entry (IC-36)."""

    company = serializers.SerializerMethodField()
    isCurrent = serializers.BooleanField(source="is_current", read_only=True)

    class Meta:
        model = WorkExperience
        fields = ["id", "company", "role", "isCurrent"]
        read_only_fields = fields

    def get_company(self, obj):
        return {"id": obj.company_id, "name": obj.company.name}


class WorkExperienceWriteSerializer(serializers.Serializer):
    """POST (all fields) or PATCH (any field but companyId) a work history entry."""

    companyId = serializers.UUIDField()
    role = serializers.CharField(
        max_length=100,
        error_messages={"blank": "Enter your role at this company.",
                        "required": "Enter your role at this company."},
    )
    isCurrent = serializers.BooleanField(default=False)

    def validate_companyId(self, value):
        company = Company.objects.filter(pk=value).first()
        if company is None:
            raise serializers.ValidationError("Company not found.")
        return company

    def validate(self, attrs):
        if self.partial and "companyId" in self.initial_data:
            raise serializers.ValidationError(
                "The company can't be changed. Remove this entry and add a new one."
            )
        return attrs


class CompanyListingSerializer(serializers.Serializer):
    listedOnCompanyPages = serializers.BooleanField()
