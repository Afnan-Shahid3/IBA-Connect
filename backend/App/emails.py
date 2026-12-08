from django.conf import settings
from django.core.mail import send_mail
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from .tokens import make_confirmation_token


def send_confirmation_email(user):
    link = f"{settings.FRONTEND_URL}/confirm/{make_confirmation_token(user)}"
    send_mail(
        subject="Confirm your IBA Connect account",
        message=(
            f"Hi {user.full_name},\n\n"
            f"Confirm your email by opening this link:\n{link}\n\n"
            "The link expires in 24 hours."
        ),
        from_email=None,  # uses DEFAULT_FROM_EMAIL
        recipient_list=[user.email],
    )

def send_password_reset_email(user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    link = f"{settings.FRONTEND_URL}/reset-password/{uid}/{token}"
    send_mail(
        subject="Reset your IBA Connect password",
        message=(
            f"Hi {user.full_name},\n\n"
            f"Use this link to choose a new password:\n{link}\n\n"
            "The link expires in 1 hour. If you didn't ask for this, you can ignore this email."
        ),
        from_email=None,
        recipient_list=[user.email],
    )


def send_status_change_email(application):
    """IC-28: tell the applicant an alumnus changed their Referral application."""
    posting = application.posting
    applicant = application.applicant
    send_mail(
        subject=f"Update on your application: {posting.title}",
        message=(
            f"Hi {applicant.full_name},\n\n"
            f"Your application for {posting.title} at {posting.company.name} "
            f"is now: {application.status}.\n\n"
            f"View the posting:\n{settings.FRONTEND_URL}/postings/{posting.id}\n"
        ),
        from_email=None,
        recipient_list=[applicant.email],
    )

