from django.conf import settings
from django.core import signing

SALT = "accounts.email-confirmation"


def make_confirmation_token(user):
    return signing.dumps({"uid": str(user.id)}, salt=SALT)


def read_confirmation_token(token):
    # Used by the confirm endpoint in the next story.
    return signing.loads(token, salt=SALT, max_age=settings.CONFIRMATION_TOKEN_MAX_AGE)