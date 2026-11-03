# IBA-Connect

A job and internship platform exclusive to verified IBA students and alumni, with company reviews and alumni-company discovery.

**Course:** Software Engineering (3CH), IBA Karachi
**Team:** RAD-UL-FASAD

| Member | ERP |
|---|---|
| Syed Afnan | 30224 |
| Faraz Ahmed | 30503 |
| Raheel Shaikh | 31554 |
| Zainab Fasih | 30533 |

## Core Features
- Auth and roles (Student / Alumni via IBA email)
- Opportunity posting (Referral vs Shared postings)
- Browsing and application tracking
- Company reviews
- Alumni-company discovery

## Tech Stack
| Layer | Technology |
|---|---|
| Frontend | React (Vite) |
| Backend | Django + Django REST Framework |
| Database | PostgreSQL |
| Email | Gmail SMTP |
| Tools | GitHub, JIRA, Figma |

## Project Structure
```
IBA-Connect/
├── backend/     # Django + DRF API
├── frontend/    # React app (Vite)
├── .gitignore
└── README.md
```

## Prerequisites
- [Python](https://www.python.org/downloads/) 3.10+
- [Node.js](https://nodejs.org/) (LTS)
- [PostgreSQL](https://www.postgresql.org/download/) 14+
- Git

## Setup

### 1. Clone the repo
```bash
git clone https://github.com/Afnan-Shahid3/IBA-Connect.git
cd IBA-Connect
```

### 2. Database (PostgreSQL)
Open `psql` and run:
```sql
CREATE DATABASE ibaconnect_dev;
CREATE USER ibaconnect_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE ibaconnect_dev TO ibaconnect_user;
\c ibaconnect_dev
GRANT ALL ON SCHEMA public TO ibaconnect_user;
```
Each developer runs their own local database.

### 3. Backend
```bash
cd backend
python -m venv venv

# activate the virtual environment
source venv/bin/activate        # Mac / Linux
venv\Scripts\activate           # Windows

pip install -r requirements.txt
cp .env.example .env            # Windows: copy .env.example .env
```
Open `backend/.env` and fill in your real database password, then:
```bash
python manage.py migrate
python manage.py runserver
```
The API runs at http://localhost:8000.

### 4. Frontend
In a second terminal:
```bash
cd frontend
npm install
cp .env.example .env            # Windows: copy .env.example .env
npm run dev
```
The app runs at http://localhost:5173.

## Environment Variables
Real `.env` files are never committed. Copy the `.env.example` in each folder and fill in your own values.

| File | Variable | Purpose |
|---|---|---|
| backend/.env | DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT | PostgreSQL connection |
| frontend/.env | VITE_API_URL | Backend API address (default `http://localhost:8000`) |

## Project Management
Tasks and sprints are tracked in JIRA: [IBA-Connect Board](https://afnanhfs016.atlassian.net/jira/software/projects/IC/boards/2)