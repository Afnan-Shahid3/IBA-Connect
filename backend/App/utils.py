from datetime import date
import re
from .models import User, Company


def role_for_graduation_year(year):
    """Current year or earlier = Alumni, later = Student."""
    return User.Role.ALUMNI if year <= date.today().year else User.Role.STUDENT

LEGAL_SUFFIXES = {
    "ltd", "limited", "pvt", "private", "inc", "incorporated",
    "llc", "corp", "corporation", "co", "company", "plc",
}


def company_tokens(name):
    tokens = re.sub(r"[^\w\s]", " ", name.casefold()).split()
    while len(tokens) > 1 and tokens[-1] in LEGAL_SUFFIXES:
        tokens.pop()
    return tokens


def find_similar_company(name):
    """Return an existing company whose name is the same or a whole-word prefix/extension."""
    new = company_tokens(name)
    if not new:
        return None
    for company in Company.objects.all():
        existing = company_tokens(company.name)
        shorter, longer = sorted((new, existing), key=len)
        if longer[: len(shorter)] == shorter:
            return company
    return None