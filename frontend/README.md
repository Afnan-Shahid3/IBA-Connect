# Frontend Guide

Stack: React (Vite), React Router, Tailwind CSS v4. Font: Inter (loaded in `index.html`). API calls go through `src/api.js`.

## Setup
```bash
cd frontend
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run dev                 # http://localhost:5173
```
- `VITE_API_URL` is the backend address **without** the path (default `http://localhost:8000`). `api.js` adds `/api/v1` itself.
- The backend must be running, and you need an account to log in with (`python manage.py createsuperuser`).
- Restart `npm run dev` after changing `.env` or `vite.config.js`.

## Folder map
```
src/
├── api.js              # apiRequest(): the only place that calls the backend
├── auth/AuthContext.jsx  # login state: token, user, login(), logout()
├── components/         # shared UI: Button, Input, Card, Navbar
├── pages/              # one file per page (LoginPage.jsx, ...)
├── App.jsx             # routes + ProtectedRoute
├── main.jsx            # providers (Router, Auth) + imports index.css
└── index.css           # Tailwind import + theme (colours, font)
```

## Rules (paste this file into your AI prompt before generating code)
1. **Colours and fonts come only from the theme** in `src/index.css`: `bg-primary`, `bg-surface`, `bg-background`, `text-text`, `text-muted`, `border-border`, `text-error`, `text-success`. Never use raw colours (`bg-blue-600`, `#1f4e79`, `text-gray-500`).
2. **Use the shared components** in `src/components/` (`Button`, `Input`, `Card`, `Navbar`) for buttons, inputs, cards and navigation. Don't create new variants. If something is missing, ask the group first.
3. **One page per file** in `src/pages/`. Edit only your own pages.
4. **Shared files change only through small, announced PRs:** `index.css`, `index.html`, `components/`, `App.jsx`, `api.js`, `auth/`.
5. **Match the wireframe:** same layout and element order. Include a screenshot next to the wireframe in your PR.
6. **No backend assumptions:** follow the API document for URLs and response shapes. All requests go through `apiRequest` in `src/api.js`. It sends the token when you pass `token`, and throws an `Error` whose message is the backend's `message`, so show it with `err.message`.
7. **Read login state only through `useAuth()`** (`token`, `user`, `login`, `logout`). Never read or write `localStorage` directly in a page.

## Navbar and roles
- There is **one** `Navbar` for everyone. It shows different links depending on login state and `user.role`, so don't make separate navbars per role. To add a link, edit `Navbar.jsx` in a small announced PR.
- `user.role` is exactly `"Student"` or `"Alumni"` (capitalised). Compare with those strings, or the check silently fails.
- Alumni have everything students have, plus alumni-only features (posting).
- Hiding a link is **not security**. Alumni-only pages must also check `user.role === "Alumni"` and redirect otherwise. The real enforcement is the backend's 403.

## Adding a page (checklist)
1. Create `src/pages/YourPage.jsx` using the shared components.
2. Add its route in `App.jsx` (pull `main` first, since everyone edits this file). Wrap it in `ProtectedRoute` if the user must be logged in.
3. Add a Navbar link only if the wireframe has one.
4. Test: logged out, logged in as a student, and (if relevant) as an alumnus.
5. PR with a screenshot next to the wireframe.

## Theme colours
- `primary` / `primary-dark`: main buttons and links (dark for hover)
- `background` / `surface`: page background / cards and forms
- `text` / `muted`: normal text / hints and secondary text
- `border`: input outlines and dividers
- `error` / `success`: validation and confirmation messages

The palette and font are **temporary** until the team decides. Always use the names above, so changing the values in `index.css` updates every page.

## Git workflow
- Branch from an up-to-date `main`: `Features/IC-<ticket>`
- One branch per Jira card, one person per page
- Pull `main` before opening a PR and again before adding a route to `App.jsx`
- Never commit directly to `main`, and have someone else review your PR