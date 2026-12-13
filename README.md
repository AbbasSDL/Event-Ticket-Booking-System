# Eventide

Eventide is a full-stack ticket booking application. Attendees can register, discover events, book tickets through demo checkout, manage their profiles, and cancel eligible bookings. Organizers use a separate portal to manage events, availability, and event media.

- **Frontend** uses React, TypeScript, Vite, and Tailwind CSS. Vitest and Testing Library cover UI and API behavior. Playwright and axe-core cover browser journeys and automated accessibility checks.
- **Backend** uses FastAPI, Pydantic, SQLAlchemy, Alembic, and PostgreSQL. Pytest uses isolated SQLite databases by default and can run a PostgreSQL concurrency check.
- **Payments** use demo Card and UPI methods. Checkout makes no real charge and collects no payment credentials.

## Prerequisites

- Node.js 22.22.2+, 24.15+, or 26+ with npm. The repository was checked with Node.js 26.
- Python 3.12 or newer.
- A Neon PostgreSQL database and role for Eventide.
- Chrome or a Playwright-installed Chromium browser for the browser suite.

## Start the backend

From the repository root:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e '.[test]'
test -f .env || cp .env.example .env
```

In Neon Console, open **Connect**, select your branch and database, and copy the pooled connection string into `DATABASE_URL` in `backend/.env`. Turn off **Connection pooling** and copy the direct connection string into `DATABASE_URL_UNPOOLED` for Alembic. If you put a direct URL in `DATABASE_URL`, Alembic can use it too. Keep the TLS options from both URLs. [Neon connection guide](https://neon.com/docs/connect/connect-from-any-app)

Replace the example `JWT_SECRET_KEY` with a random secret of at least 32 characters. `ACCESS_TOKEN_EXPIRE_MINUTES` defaults to 30. `MEDIA_DIRECTORY` can override the default `backend/media/` directory. Keep the database and media directory together in backups.

To bring over existing users, events, and bookings, restore a dump of your local PostgreSQL database into an empty Neon database before running Alembic. [Neon dump and restore guide](https://neon.com/docs/import/migrate-from-postgres)

```bash
alembic upgrade head
uvicorn app.main:app --reload
```

Public registration creates attendee accounts. For local organizer setup, register a test account first, then have an authorized database administrator set its role using a parameterized update in the development database. Sign in through the Admin tab and complete the organizer profile. Existing event accents including NVIDIA GTC, Q2B, NeurIPS, and IEEE QCE are applied by event code or name. See [the event pass design notes](event-pass-ui-3d-spec.md).

## Start the frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite. The development server proxies `/api` and `/media` to `http://127.0.0.1:8000`. Copy `.env.example` to `.env` if you need a different `EVENTIDE_API_TARGET` or a confirmed display currency. `VITE_TICKET_CURRENCY` defaults to USD to match the previous display. Set it to INR only for a deployment where the stored amounts are in rupees. The setting changes display formatting and leaves stored amounts intact.

Organizers can preview fields and an image from a public event link. Review the preview before saving, particularly the price, date, and seat availability. The image endpoint accepts JPEG, PNG, and WebP files up to 5 MB.

## Quality checks

Run frontend checks from `frontend/`:

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

Run backend tests from `backend/` with its virtual environment active:

```bash
python -m pytest
```

To include the concurrent booking and cancellation test, set `EVENTIDE_TEST_POSTGRES_URL` to a **disposable test database**. The test creates its own uniquely named schema and removes it after the run.

The browser suite builds the frontend, starts a loopback-only FastAPI server with synthetic users and events, and writes screenshots and JSON results to `frontend/test-results/browser/`. It uses the backend environment at `backend/.venv` by default. Set `EVENTIDE_TEST_PYTHON` to a different Python executable with the backend dependencies when needed.

```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

To use installed Google Chrome, run `EVENTIDE_BROWSER_CHANNEL=chrome npm run test:e2e`.

## Production build

Run `npm ci` and `npm run build` in `frontend/`. Serve `frontend/dist/` over HTTPS. Route `/api/` and `/media/` to FastAPI on the same origin, and route client pages such as `/user/tickets` and `/admin/home` to `index.html`. Apply the Alembic migrations to the production database before starting the API. Keep backend secrets out of frontend environment variables.

## Project structure

```text
frontend/
  src/app/              App composition, session lifecycle, theme, navigation
  src/features/         Authentication, discovery, bookings, profiles, organizer workspace
  src/components/       Shared inputs, buttons, dialogs, and workspace layout
  src/services/         HTTP, browser session, and response validation
  src/styles/           Tailwind theme, shared styles, focus, and motion
  src/tests/            Vitest and Testing Library coverage
  e2e/                  Browser journeys, responsive checks, accessibility scans
backend/
  app/api/              HTTP routes, authorization dependencies, request errors
  app/services/         Booking, event, media, import, and authentication rules
  app/repositories/     SQLAlchemy queries and inventory writes
  app/models/           SQLAlchemy models
  app/schemas/          Pydantic request and response models
  migrations/           Alembic versions
  tests/                Unit, API, and PostgreSQL verification
docs/                   Architecture, coding standards, UX audit, refactoring report
```

See [architecture](docs/ARCHITECTURE.md), [coding standards](docs/CODING_STANDARDS.md), [UI and UX audit](docs/UI_UX_AUDIT.md), and [refactoring report](docs/REFACTORING_REPORT.md).

## My AI Usage

GitHub Copilot helped draft the original API, data model, authentication code, and tests. Codex assisted with the Eventide refactor, regression tests, browser verification, and documentation. For the assignment submission, review and personalize this disclosure and save exported chat history under `prompts/` as required by [the kata brief](Event%20Ticket%20Booking%20System.md).
