from datetime import date, timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from App.models import AlumniProfile, Company, Posting, User, WorkExperience

COMPANIES = [
    ("Acme Software", "Software"),
    ("Indus Fintech", "Finance"),
    ("Karachi Analytics", "Data & AI"),
    ("Sindh Logistics", "Logistics"),
    ("Clifton Labs", "Research"),
]

# (type, title, roleType, company, status, days_ago)
POSTINGS = [
    ("Referral", "Backend Developer Intern", "internship", "Acme Software", "Active", 1),
    ("Shared", "Frontend Developer Intern", "internship", "Acme Software", "Active", 2),
    ("Referral", "Junior Data Analyst", "fulltime", "Karachi Analytics", "Active", 3),
    ("Shared", "Machine Learning Intern", "internship", "Karachi Analytics", "Active", 4),
    ("Referral", "Associate Software Engineer", "fulltime", "Indus Fintech", "Active", 5),
    ("Shared", "Business Analyst Intern", "internship", "Indus Fintech", "Active", 6),
    ("Referral", "Operations Management Trainee", "fulltime", "Sindh Logistics", "Active", 7),
    ("Shared", "Supply Chain Intern", "internship", "Sindh Logistics", "Active", 8),
    ("Referral", "Research Assistant", "internship", "Clifton Labs", "Active", 9),
    ("Shared", "Data Engineer", "fulltime", "Clifton Labs", "Active", 10),
    ("Referral", "QA Engineer", "fulltime", "Acme Software", "Active", 11),
    ("Shared", "UI Designer Intern", "internship", "Indus Fintech", "Active", 12),
    ("Referral", "Old closed posting", "internship", "Acme Software", "Closed", 30),
]


class Command(BaseCommand):
    help = "Create sample companies, postings and two test users (development only)."

    def handle(self, *args, **options):
        alum = self._user("seed.alumni@khi.iba.edu.pk", "Seed Alumnus", 2022, User.Role.ALUMNI)
        AlumniProfile.objects.get_or_create(user=alum)
        self._user("seed.student@khi.iba.edu.pk", "Seed Student", 2028, User.Role.STUDENT)

        companies = {}
        for name, industry in COMPANIES:
            companies[name], _ = Company.objects.get_or_create(
                name=name, defaults={"industry": industry}
            )

        created = 0
        for ptype, title, role_type, company, status, days_ago in POSTINGS:
            referral = ptype == "Referral"
            _, was_created = Posting.objects.get_or_create(
                title=title,
                company=companies[company],
                defaults={
                    "type": ptype,
                    "description": f"Sample posting for {title}.",
                    "requirements": "Sample requirements." if referral else None,
                    "deadline": date.today() + timedelta(days=30) if referral else None,
                    "external_url": None if referral else "https://example.com/apply",
                    "role_type": role_type,
                    "status": status,
                    "created_by": alum,
                    "created_at": timezone.now() - timedelta(days=days_ago),
                },
            )
            created += was_created

        # IC-36/37: work history so the company pages show alumni.
        # Seed Alumnus: current at Acme, shares contact links.
        # Seed Alumnus Two: former at Acme, now at Karachi Analytics, no links shared.
        alum2 = self._user("seed.alumni2@khi.iba.edu.pk", "Seed Alumnus Two", 2020, User.Role.ALUMNI)
        self._work(alum, [("Acme Software", "Software Engineer", True),
                          ("Indus Fintech", "Data Analyst Intern", False)], companies,
                   whatsapp="+923001234567", linkedin="https://www.linkedin.com/in/seed-alumnus")
        self._work(alum2, [("Karachi Analytics", "Data Scientist", True),
                           ("Acme Software", "QA Engineer", False)], companies)

        self.stdout.write(self.style.SUCCESS(f"Done. {created} new postings created."))
        self.stdout.write(
            "Test logins (password: SeedPass123!): seed.alumni@khi.iba.edu.pk, "
            "seed.alumni2@khi.iba.edu.pk, seed.student@khi.iba.edu.pk"
        )

    def _work(self, user, jobs, companies, whatsapp="", linkedin=""):
        """Give an alumnus a work history and list them on those company pages."""
        profile, _ = AlumniProfile.objects.get_or_create(user=user)
        for company, role, is_current in jobs:
            WorkExperience.objects.get_or_create(
                profile=profile, company=companies[company],
                defaults={"role": role, "is_current": is_current},
            )
        profile.listed_on_company_pages = True
        profile.whatsapp = whatsapp
        profile.linkedin_url = linkedin
        profile.contact_visible = bool(whatsapp or linkedin)
        profile.save(update_fields=["listed_on_company_pages", "whatsapp", "linkedin_url", "contact_visible"])
        profile.sync_current_employer()

    def _user(self, email, name, year, role):
        user = User.objects.filter(email=email).first()
        if user:
            return user
        return User.objects.create_user(
            email=email, password="SeedPass123!", full_name=name,
            program="BS CS", graduation_year=year, role=role, is_verified=True,
        )