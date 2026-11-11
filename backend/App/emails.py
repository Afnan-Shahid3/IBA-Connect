from django.conf import settings
from django.core.mail import send_mail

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