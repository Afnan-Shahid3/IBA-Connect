from django.contrib.auth.models import (
    AbstractBaseUser, BaseUserManager, PermissionsMixin
)
from django.db import models
from django.utils import timezone
from django.core.validators import MaxValueValidator, MinValueValidator

import uuid


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Users must have an email address")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_verified", True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    class Role(models.TextChoices):
        STUDENT = "student", "Student"
        ALUMNI = "alumni", "Alumni"
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150)
    role = models.CharField(
        max_length=10, choices=Role.choices, default=Role.STUDENT
    )
    graduation_year = models.PositiveIntegerField(null=True, blank=True)
    is_verified = models.BooleanField(default=False)

    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)
    program = models.CharField(max_length=100, blank=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["full_name"]

    def __str__(self):
        return self.email


class AlumniProfile(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name="alumni_profile"
    )
    contact_visible = models.BooleanField(default=False)
    whatsapp = models.CharField(max_length=30, blank=True)
    linkedin_url = models.URLField(blank=True)

    current_employer = models.ForeignKey(
    "Company", null=True, blank=True, on_delete=models.SET_NULL, related_name="alumni"
)
    # IC-36: off by default. Only alumni who turn this on appear on company pages.
    listed_on_company_pages = models.BooleanField(default=False)

    def sync_current_employer(self):
        """Keep current_employer in step with the work history (IC-36)."""
        current = self.experiences.filter(is_current=True).order_by("-created_at").first()
        company_id = current.company_id if current else None
        if self.current_employer_id != company_id:
            self.current_employer_id = company_id
            self.save(update_fields=["current_employer"])

    def __str__(self):
        return f"Alumni profile of {self.user.email}"


class WorkExperience(models.Model):
    """A company an alumnus works or worked at (IC-36).

    One entry per company: the role is the latest one they held there.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    profile = models.ForeignKey(
        AlumniProfile, on_delete=models.CASCADE, related_name="experiences"
    )
    company = models.ForeignKey(
        "Company", on_delete=models.PROTECT, related_name="alumni_experiences"
    )
    role = models.CharField(max_length=100)
    is_current = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-is_current", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["profile", "company"], name="one_experience_per_company"
            )
        ]

    def __str__(self):
        return f"{self.profile.user.email} at {self.company.name} ({self.role})"


class Company(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200, unique=True)
    industry = models.CharField(max_length=100, null=True, blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Posting(models.Model):
    class Type(models.TextChoices):
        REFERRAL = "Referral", "Referral"
        SHARED = "Shared", "Shared"

    class RoleType(models.TextChoices):
        INTERNSHIP = "internship", "Internship"
        FULLTIME = "fulltime", "Full-time"

    class Status(models.TextChoices):
        ACTIVE = "Active", "Active"
        CLOSED = "Closed", "Closed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    type = models.CharField(max_length=10, choices=Type.choices)
    title = models.CharField(max_length=200)
    description = models.TextField()
    requirements = models.TextField(null=True, blank=True)   # Referral only
    deadline = models.DateField(null=True, blank=True)       # Referral only
    external_url = models.URLField(null=True, blank=True)    # Shared only
    role_type = models.CharField(max_length=12, choices=RoleType.choices)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE)
    company = models.ForeignKey(Company, on_delete=models.PROTECT, related_name="postings")
    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name="postings")
    created_at = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return f"{self.title} ({self.company.name})"

class Application(models.Model):
    """A user's application to a posting (IC-25, IC-26).

    Who keeps the status up to date depends on the posting type:
    Shared   -> the applicant (they apply on the company's own site)
    Referral -> the alumnus who posted it (IC-27)
    """

    class Status(models.TextChoices):
        APPLIED = "Applied", "Applied"
        INTERVIEWING = "Interviewing", "Interviewing"
        OFFER = "Offer", "Offer"
        REJECTED = "Rejected", "Rejected"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    posting = models.ForeignKey(Posting, on_delete=models.CASCADE, related_name="applications")
    applicant = models.ForeignKey(User, on_delete=models.CASCADE, related_name="applications")
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.APPLIED)
    cover_note = models.TextField(blank=True)  # Referral only, optional
    created_at = models.DateTimeField(default=timezone.now)
    status_updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-status_updated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["posting", "applicant"], name="one_application_per_posting"
            )
        ]

    @property
    def tracked_by(self):
        return "student" if self.posting.type == Posting.Type.SHARED else "alumni"

    # Forward order for IC-27. Stages may be skipped; Offer and Rejected end it.
    STATUS_ORDER = [Status.APPLIED, Status.INTERVIEWING, Status.OFFER]
    TERMINAL_STATUSES = {Status.OFFER, Status.REJECTED}

    def transition_error(self, new_status):
        """Return why the status can't move to new_status, or None if it can."""
        if new_status == self.status:
            return None
        if self.status in self.TERMINAL_STATUSES:
            return f"This application is already {self.status} and can't be changed."
        if new_status == self.Status.REJECTED:
            return None
        order = self.STATUS_ORDER
        if order.index(new_status) < order.index(self.status):
            return f"Status can't move back from {self.status} to {new_status}."
        return None

    def set_status(self, status):
        self.status = status
        self.status_updated_at = timezone.now()

    def __str__(self):
        return f"{self.applicant.email} -> {self.posting.title} ({self.status})"

class Review(models.Model):
    """A company review (IC-30, FR17).

    The reviewer is stored for moderation only and is never returned
    by the API (NFR4).
    """

    RATING_VALIDATORS = [MinValueValidator(1), MaxValueValidator(5)]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    company = models.ForeignKey(Company, on_delete=models.PROTECT, related_name="reviews")
    reviewer = models.ForeignKey(User, on_delete=models.CASCADE, related_name="reviews")
    culture_rating = models.PositiveSmallIntegerField(validators=RATING_VALIDATORS)
    learning_rating = models.PositiveSmallIntegerField(validators=RATING_VALIDATORS)
    compensation_rating = models.PositiveSmallIntegerField(validators=RATING_VALIDATORS)
    comment = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Review of {self.company.name} ({self.created_at:%Y-%m-%d})"