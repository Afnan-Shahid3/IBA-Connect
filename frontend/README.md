# IBA Connect: Frontend

The web app for IBA Connect, built with React and Vite and styled with Tailwind CSS. It talks to the Django API at `VITE_API_URL` + `/api/v1`.

## Stack

| Package | Version | Used for |
|---|---|---|
| React | 19 | UI |
| React Router | 7 | Page routing and protected routes |
| Vite | 8 | Dev server and production build |
| Tailwind CSS | 4 | Styling, with theme tokens in `src/index.css` |
| ESLint | 10 | `npm run lint` |

## Folder structure

```
frontend/
├── index.html               # loads the Lato and Playfair Display fonts
├── vite.config.js
├── .env.example             # VITE_API_URL
└── src/
    ├── main.jsx             # Router and AuthProvider around <App />
    ├── App.jsx              # every route, wrapped in ProtectedRoute where needed
    ├── index.css            # Tailwind import and the IBA red and white theme
    ├── api.js               # apiRequest(): the only place that calls the backend
    ├── applicationStatus.js # status order rules, badges and date formatting
    ├── contactLinks.js      # helpers for alumni WhatsApp / LinkedIn links
    ├── auth/
    │   ├── AuthContext.jsx  # token and user in localStorage, login(), logout()
    │   └── roles.js         # Student / Alumni checks
    ├── components/          # shared building blocks
    │   ├── Button, Card, Input, Select, Textarea, PageHeader, TypeBadge
    │   ├── Navbar           # one navbar; links change with login state and role
    │   ├── ProtectedRoute   # sends logged-out users to /login; optional role check
    │   ├── AlumniOnly       # shows its children to alumni only
    │   ├── PostingCard, PostingOwnerCard, ApplyCard, StatusSelect
    │   ├── CompanyPicker    # search a company, or add one if it doesn't exist
    │   └── ContactLinksCard, AlumniContactLinks, WorkHistoryCard
    └── pages/               # one file per page (below)
```

## Pages

| Route | Page | Who |
|---|---|---|
| `/login`, `/register` | `LoginPage`, `RegisterPage` | Public |
| `/check-email`, `/confirm/:token` | `CheckEmailPage`, `ConfirmEmailPage` | Public |
| `/forgot-password`, `/reset-password/:uid/:token` | `ForgotPasswordPage`, `ResetPasswordPage` | Public |
| `/` | `HomePage`: latest postings and shortcuts | Logged in |
| `/postings` | `BrowsePostingsPage`: filters by company, role type and posting type | Logged in |
| `/postings/:id` | `PostingDetailPage`: apply, or manage if you posted it | Logged in |
| `/postings/new`, `/postings/:id/edit` | `CreatePostingPage` | Alumni |
| `/postings/mine` | `MyPostingsPage` | Alumni |
| `/applications` | `MyApplicationsPage` | Logged in |
| `/applications/manage` | `ManageApplicationsPage`: applicants to my Referral postings | Alumni |
| `/companies/:id` | `CompanyPage`: ratings, reviews and alumni who work there | Logged in |
| `/reviews/new`, `/reviews/:id/edit` | `WriteReviewPage` | Logged in |
| `/reviews/mine` | `MyReviewsPage` | Logged in |
| `/profile` | `ProfilePage`: details, contact links and work history | Logged in |
| `/users/:id` | `PublicProfilePage` | Logged in |

## How the app talks to the API

- Every request goes through `apiRequest(path, { method, body, token })` in `src/api.js`. It adds `Authorization: Bearer <token>` when a token is passed.
- On an error it throws an `Error` whose message is the backend's `message`, so pages show `err.message`.
- A 401 on a logged-in request fires a session-expired event. `AuthContext` listens for it and logs the user out.
- Login state is read only through `useAuth()` (`token`, `user`, `isAlumni`, `login`, `logout`).

## Design

- Colours and fonts come from the theme in `src/index.css`: `primary` (IBA red `#7F1519`), `primary-dark`, `primary-soft`, `background`, `surface`, `text`, `muted`, `border`, `error`, `success`.
- Headings use Playfair Display. Body text uses Lato.
- Pages use the shared components and theme names rather than raw colours, so a change in `index.css` updates the whole app.

## Setup

```bash
cd frontend
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run dev                 # http://localhost:5173
```

- `VITE_API_URL` is the backend address without a path (default `http://localhost:8000`). `api.js` adds `/api/v1` itself.
- The backend must be running. See the [root README](../README.md).
- Restart `npm run dev` after changing `.env` or `vite.config.js`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the `dist/` build locally |
| `npm run lint` | ESLint |
