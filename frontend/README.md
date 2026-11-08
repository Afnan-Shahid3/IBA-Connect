# Frontend Guide

Stack: React (Vite), React Router, Tailwind CSS v4. API calls go through `src/api.js`.

## Rules (paste this file into your AI prompt before generating code)
1. **Colours and fonts come only from the theme** in `src/index.css`: `bg-primary`, `bg-surface`, `bg-background`, `text-text`, `text-muted`, `border-border`, `text-error`, `text-success`. Never use raw colours (`bg-blue-600`, `#1f4e79`, `text-gray-500`).
2. **Use the shared components** in `src/components/` (`Button`, `Input`, `Card`) for buttons, inputs and cards. Don't create new variants. If something is missing, ask the group first.
3. **One page per file** in `src/pages/`. Edit only your own pages.
4. **Shared files change only through small, announced PRs:** `index.css`, `components/`, `App.jsx`, `api.js`, `auth/`.
5. **Match the wireframe:** same layout and element order. Include a screenshot next to the wireframe in your PR.
6. **No backend assumptions:** follow the API document for URLs and response shapes. All requests go through `apiRequest` in `src/api.js`.

## Theme colours
- `primary` / `primary-dark`: main buttons and links (dark for hover)
- `background` / `surface`: page background / cards and forms
- `text` / `muted`: normal text / hints and secondary text
- `border`: input outlines and dividers
- `error` / `success`: validation and confirmation messages

## Git workflow
- Branch from an up-to-date `main`: `Features/IC-<ticket>`
- One branch per Jira card, one person per page
- Pull `main` before opening a PR and again before adding a route to `App.jsx`
- Never commit directly to `main`, and have someone else review your PR