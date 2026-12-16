# IBA Connect: Backend

The REST API for IBA Connect, built with Django and Django REST Framework, with a PostgreSQL database. Every endpoint is under `/api/v1/`. The full reference is in [`docs/API_Documentation.md`](../docs/API_Documentation.md).

## Stack

| Package | Version | Used for |
|---|---|---|
| Django | 6.1 | Models, ORM, admin panel, email |
| Django REST Framework | 3.18 | API views, serializers, permissions |
| djangorestframework-simplejwt | 5.5 | JWT login tokens |
| django-cors-headers | 4.9 | Lets the React app on port 5173 call the API |
| psycopg2-binary | 2.9 | PostgreSQL driver |
| python-dotenv | 1.2 | Reads `backend/.env` |

## Folder structure

```
backend/
├── config/                  # Django project settings
│   ├── settings.py          # database, JWT, CORS, email and app settings
│   └── urls.py              # /admin/, /api/v1/ and the JWT token routes
├── App/                     # the application: all features live here
│   ├── models.py            # User, AlumniProfile, WorkExperience, Company,
│   │                        #   Posting, Application, Review
│   ├── serializers.py       # JSON in and out, plus input validation
│   ├── views.py             # one view class per endpoint group
│   ├── urls.py              # every /api/v1/ route
│   ├── permissions.py       # IsVerified, IsAlumni, IsAlumniOrReadOnly, IsOwnerOrReadOnly
│   ├── exceptions.py        # turns every error into {"code", "message"}
│   ├── emails.py            # confirmation, password reset and status change emails
│   ├── tokens.py            # signed email confirmation tokens (24 hours)
│   ├── utils.py             # role from graduation year, duplicate company check
│   ├── admin.py             # Django admin registration for every model
│   ├── tests.py             # API tests
│   ├── migrations/          # database schema history
│   └── management/commands/
│       └── seed_postings.py # sample companies, postings and test users
├── manage.py
├── requirements.txt
└── .env.example             # copy to .env and fill in
```

## How a request flows

1. `config/urls.py` sends `/api/v1/...` to `App/urls.py`, which picks the view.
2. DRF reads the `Authorization: Bearer <token>` header with `JWTAuthentication` (set once in `settings.py`).
3. Permission classes run. The default is logged in **and** email confirmed (`IsAuthenticated` + `IsVerified`). Alumni-only views add `IsAlumni`.
4. The view checks ownership where needed (for example, only the author can edit a posting) and uses a serializer to validate input and shape the response.
5. Any error goes through `exceptions.py`, so the frontend always gets `{"code": 400, "message": "..."}`.

## Main rules in the code

| Rule | Where |
|---|---|
| Only `@khi.iba.edu.pk` emails can register | `RegisterSerializer` |
| Role comes from the graduation year: this year or earlier is Alumni, later is Student | `utils.role_for_graduation_year` |
| Accounts can't log in until the email link is opened | `LoginView`, `IsVerified` |
| Login email is matched in any letter case | `LoginView` |
| Only alumni can create postings. Only the author can edit, close or delete one | `PostingListView`, `PostingDetailView`, `ClosePostingView` |
| A posting's type (Referral or Shared) never changes after creation | `PostingUpdateSerializer` |
| One application per student per posting | `Application` unique constraint |
| Status moves forward only: Applied, Interviewing, Offer. Rejected can come from any open stage. Offer and Rejected are final | `Application.transition_error` |
| Shared postings: the student updates the status. Referral postings: the alumnus updates it and the student is emailed | `ApplicationStatusView` |
| A review never shows who wrote it | `ReviewSerializer` |
| Contact links and company page listing are off until the alumnus turns them on | `ContactLinksSerializer`, `WorkHistoryView` |
| Near-duplicate company names are refused ("Acme" and "Acme Ltd") | `utils.find_similar_company` |

## Setup

The [root README](../README.md) has the full setup, including the database. In short:

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # then fill in DB_PASSWORD
python manage.py migrate
python manage.py runserver      # http://localhost:8000
```

## Environment variables (`backend/.env`)

| Variable | Purpose |
|---|---|
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | PostgreSQL connection |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Email server (Mailtrap during development) |
| `FRONTEND_URL` | Optional. Used to build the links in emails. Default `http://localhost:5173` |

If any of the SMTP values is empty, emails are printed in the `runserver` terminal instead of being sent. Restart `runserver` after changing `.env`, because it only reloads on `.py` changes.

## Useful commands

```bash
python manage.py test App            # run the API tests
python manage.py seed_postings       # sample companies, postings and two test accounts
python manage.py createsuperuser     # an account for the admin panel
python manage.py makemigrations      # after changing models.py
python manage.py migrate             # apply migrations
```

The seed command prints the test account emails and password when it finishes.

## Admin panel

Open http://localhost:8000/admin/ and log in with a superuser account. Every model is registered there, so users, postings, applications, companies and reviews can be viewed, edited or removed. Reviews show the reviewer in the admin only, for moderation.
