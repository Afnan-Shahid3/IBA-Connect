from datetime import date

from .models import User


def role_for_graduation_year(year):
    """Current year or earlier = Alumni, later = Student."""
    return User.Role.ALUMNI if year <= date.today().year else User.Role.STUDENT