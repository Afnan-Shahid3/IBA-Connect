# IBA Connect

A job and internship platform only for verified IBA students and alumni. Alumni post referral and shared opportunities. Students apply and track their applications. Everyone can review companies and find alumni who work there.

**Course:** Software Engineering (3CH), IBA Karachi
**Team:** RAD-UL-FASAD

| Member | ERP |
|---|---|
| Syed Afnan | 30224 |
| Faraz Ahmed | 30503 |
| Raheel Shaikh | 31554 |
| Zainab Fasih | 30533 |

## Features

- **Accounts:** sign up with an `@khi.iba.edu.pk` email, confirm by email link, log in, reset a forgotten password. The role (Student or Alumni) comes from the graduation year.
- **Postings:** alumni create **Referral** postings (apply inside the app) or **Shared** postings (a link to the company's own site). Authors can edit, close or delete their postings.
- **Browse:** filter open postings by company, role type (internship or full-time) and posting type.
- **Applications:** apply once per posting and track the status (Applied, Interviewing, Offer, Rejected). Alumni update Referral applications and the student gets an email. Students update their own Shared applications.
- **Company pages:** average ratings, anonymous reviews, and alumni who chose to be listed there.
- **Reviews:** rate a company on culture, learning and compensation, then edit or delete your own reviews.
- **Alumni profile:** work history, and optional WhatsApp and LinkedIn links shown to logged-in users.
- **Admin panel:** Django admin at `/admin/` to view, edit or remove any record.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4 |
| Backend | Django 6.1, Django REST Framework 3.18, SimpleJWT |
| Database | PostgreSQL |
| Email | SMTP (Mailtrap during development) |
| Tools | GitHub, Jira, Figma |

## Project Structure

```
IBA-Connect/
├── backend/            # Django + DRF API (see backend/README.md)
│   ├── config/         # settings and root URLs
│   └── App/            # models, serializers, views, URLs, permissions, emails, tests
├── frontend/           # React app (see frontend/README.md)
│   └── src/            # pages, shared components, auth, API client
├── docs/
│   └── API_Documentation.md   # API reference, v1.1
└── README.md
```

## Prerequisites

- [Python](https://www.python.org/downloads/) 3.12 or newer
- [Node.js](https://nodejs.org/) 20 or newer
- [PostgreSQL](https://www.postgresql.org/download/) 14 or newer
- Git

## Build and Run

### 1. Clone the repo
```bash
git clone https://github.com/Afnan-Shahid3/IBA-Connect.git
cd IBA-Connect
```

### 2. Create the database
Open `psql` as the `postgres` user (Linux: `sudo -u postgres psql`) and run:
```sql
CREATE DATABASE ibaconnect_dev;
CREATE USER ibaconnect_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE ibaconnect_dev TO ibaconnect_user;
\c ibaconnect_dev
GRANT ALL ON SCHEMA public TO ibaconnect_user;
```

### 3. Backend
```bash
cd backend
python -m venv venv

source venv/bin/activate        # Mac / Linux
venv\Scripts\activate           # Windows

pip install -r requirements.txt
cp .env.example .env            # Windows: copy .env.example .env
```
Open `backend/.env` and set `DB_PASSWORD` to the password from step 2. The SMTP values are optional. See [Email](#email) below.

```bash
python manage.py migrate
python manage.py seed_postings       # optional: sample data and two test accounts
python manage.py createsuperuser     # optional: an account for /admin/
python manage.py runserver
```
The API runs at http://localhost:8000. The admin panel is at http://localhost:8000/admin/.

### 4. Frontend
In a second terminal:
```bash
cd frontend
npm install
cp .env.example .env            # Windows: copy .env.example .env
npm run dev
```
Open http://localhost:5173 in your browser.

### 5. Production build (optional)
```bash
cd frontend
npm run build                   # output in frontend/dist/
npm run preview
```

## Logging In

- **Use the seed accounts:** `seed_postings` creates one student and one alumni account and prints their emails and password in the terminal.
- **Or register a new account:** use an `@khi.iba.edu.pk` email, then open the confirmation link. Without SMTP settings, the link is printed in the `runserver` terminal.

## Email

Emails are used for account confirmation, password reset and Referral status updates.

- **Without SMTP settings:** emails are printed in the `runserver` terminal.
- **To see them in an inbox:** create a free [Mailtrap](https://mailtrap.io) sandbox and copy its SMTP username and password into `backend/.env`:
  ```
  SMTP_HOST=sandbox.smtp.mailtrap.io
  SMTP_PORT=2525
  SMTP_USER=...
  SMTP_PASSWORD=...
  ```
- Restart `runserver` after editing `.env`.

## Environment Variables

Real `.env` files are never committed. Copy `.env.example` in each folder and fill in your own values.

| File | Variable | Purpose |
|---|---|---|
| backend/.env | `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | PostgreSQL connection |
| backend/.env | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Email server (optional) |
| backend/.env | `FRONTEND_URL` | Optional. Base of links in emails (default `http://localhost:5173`) |
| frontend/.env | `VITE_API_URL` | Backend address (default `http://localhost:8000`) |

## Tests and Checks

```bash
cd backend && python manage.py test App     # backend API tests
cd frontend && npm run lint                 # frontend lint
```

## API Documentation

The full API reference is [`docs/API_Documentation.md`](docs/API_Documentation.md) (version 1.1). It lists every endpoint under `/api/v1/` with request and response examples, plus a changelog against the version 1.0 document.

## Troubleshooting

| Problem | Fix |
|---|---|
| `vite: not found` | Run `npm install` in `frontend/` |
| `password authentication failed for user "ibaconnect_user"` | The password in `backend/.env` doesn't match the database. Reset it with `ALTER USER ibaconnect_user WITH PASSWORD '...';` |
| Confirmation email never arrives | Check the SMTP values, then restart `runserver` |
| Login says the account is not confirmed | Open the confirmation link from the email or the terminal |

## Project Management

Tasks and sprints are tracked in Jira: [IBA-Connect Board](https://afnanhfs016.atlassian.net/jira/software/projects/IC/boards/2)
