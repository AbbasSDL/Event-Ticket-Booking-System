# Eventide

Eventide is a full-stack ticket booking application. Attendees can register, discover events, book tickets through demo checkout, manage their profiles, and cancel eligible bookings. Organizers use a separate portal to manage events, availability, and event media.

- **Frontend** uses React, TypeScript, Vite, and Tailwind CSS. Vitest and Testing Library cover UI and API behavior. Playwright and axe-core cover browser journeys and automated accessibility checks.
- **Backend** uses FastAPI, Pydantic, SQLAlchemy, Alembic, and PostgreSQL. Pytest uses isolated SQLite databases by default and can run a PostgreSQL concurrency check.
- **Payments** simulate Card and UPI checkout in Indian rupees. The only payment input is the choice of demo method.

## Prerequisites

- Node.js with npm. Use 22.22.2 or later in the 22.x series, 24.15.0 or later in the 24.x series, or 26.0.0 and newer.
- Python 3.12 or newer.
- A PostgreSQL database and a role that can run migrations. The setup below uses Neon.
- Google Chrome or Playwright's Chromium for the optional browser checks.

## Start the backend

Run these commands from the repository root.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e '.[test]'
test -f .env || cp .env.example .env
```

In Neon Console, open **Connect** and select your branch, database, and role. Keep the TLS options on the connection strings you copy. [Neon connection guide](https://neon.com/docs/connect/connect-from-any-app)

Set these values in `backend/.env`.

| Variable                      | Value                                                                                                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                | Required. Use the pooled Neon connection string for the API. A direct PostgreSQL connection string also works.                                               |
| `DATABASE_URL_UNPOOLED`       | Optional. Turn off **Connection pooling** in Neon to copy a direct connection string to the same database for Alembic. Alembic falls back to `DATABASE_URL`. |
| `JWT_SECRET_KEY`              | Required. Replace the example with a random secret of at least 32 characters.                                                                                |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Optional. Defaults to `30`.                                                                                                                                  |
| `MEDIA_DIRECTORY`             | Optional. Defaults to `backend/media/`. FastAPI creates the directory at startup.                                                                            |

If you are migrating an existing instance, restore its database dump into an empty destination before running Alembic. Copy its `events/` folder to the new media directory to preserve poster URLs. [Data and media migration steps](docs/DEPLOYMENT.md#move-existing-data-before-the-first-deploy)

From `backend/`, with the virtual environment active, apply the migrations and start FastAPI.

```bash
alembic upgrade head
uvicorn app.main:app --reload
```

## Start the frontend

Open a second terminal at the repository root.

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite. The development server forwards `/api` and `/media` to `http://127.0.0.1:8000`. To point Vite at a different backend, copy `frontend/.env.example` to `frontend/.env` and set `EVENTIDE_API_TARGET`.

### Set up an organizer

Public registration creates attendee accounts. To set up a local organizer, register a test account and have a database administrator set its Eventide role to `admin` in the development database. Sign in through the **Admin** tab and complete the organizer profile. [Organizer setup instructions](docs/DEPLOYMENT.md#set-up-the-first-organizer)

### Event posters

Organizers can preview event details and a poster from a public event page. Review the price, date, and seat availability before saving. Under **Event media**, upload a file or paste a direct public image URL. Both options accept JPEG, PNG, and WebP images up to 5 MiB.

The frontend matches NVIDIA GTC, Q2B, NeurIPS, and IEEE QCE accents by event code or name.

Neon stores each event's poster URL. FastAPI saves the image in the `events/` subdirectory of `MEDIA_DIRECTORY` and serves it at `/media/events/<filename>`. Back up the media directory alongside the database. If a poster goes missing, restore the matching file from backup or edit the event in the organizer portal and upload the poster again.

## Quality checks

### Frontend checks

Run these commands from `frontend/`.

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

### Backend tests

Run the test suite from `backend/` with its virtual environment active.

```bash
python -m pytest
```

To include the concurrent booking and cancellation test, set `EVENTIDE_TEST_POSTGRES_URL` to a **disposable test database**. The test creates its own uniquely named schema and removes it after the run.

### Browser checks

The browser suite builds the frontend, starts a local FastAPI server with synthetic users and events, and writes screenshots and JSON results to `frontend/test-results/browser/`. It uses `backend/.venv/bin/python` by default. Set `EVENTIDE_TEST_PYTHON` to a different Python executable with the backend dependencies when needed.

Run these commands from the repository root.

```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

To use installed Google Chrome, run `EVENTIDE_BROWSER_CHANNEL=chrome npm run test:e2e`.

## Production build

Run `npm ci` and `npm run build` in `frontend/`. Serve `frontend/dist/` over HTTPS. Route `/api/` and `/media/` to FastAPI on the same origin, and route client pages such as `/user/tickets` and `/admin/home` to `index.html`. Apply the Alembic migrations to the production database before starting the API. Store the database URLs and JWT secret in the backend environment.

On a paid Render service, keep uploaded posters on a persistent disk and set `MEDIA_DIRECTORY` to its mount path. Render Free clears uploaded files when the service restarts, redeploys, or spins down. [Render and Vercel deployment guide](docs/DEPLOYMENT.md) · [Render Free filesystem limits](https://render.com/docs/free#local-files-lost-on-redeploy)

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
docs/                   Deployment, architecture, coding standards, UX audit, refactoring report
```

- [Architecture](docs/ARCHITECTURE.md)
- [Coding standards](docs/CODING_STANDARDS.md)
- [UI and UX audit](docs/UI_UX_AUDIT.md)
- [Refactoring report](docs/REFACTORING_REPORT.md)

## My AI Usage

### AI Tools Used

I used GitHub Copilot and OpenAI Codex extensively. Copilot helped draft the
original API, database models, authentication code, and tests. Codex assisted
with refactoring, debugging, regression tests, browser checks, and documentation.

### How I Used AI During Development

I used AI to explore implementation choices, draft code, improve the React
frontend and FastAPI backend, and clarify setup and deployment instructions.

### AI-Assisted Development Workflow

When an event poster failed to load, I shared the image path and explained my
Neon setup. Codex reproduced the error, fixed the media directory setup, and
added a regression check.

### Testing and Validation of AI-Generated Code

Vitest and pytest cover UI behavior, API permissions, and booking rules,
including whether cancellation restores seats only once. Playwright exercises
attendee and organizer workflows, and axe scans selected views for accessibility
issues.

### My Responsibility and Technical Ownership

I am responsible for explaining and maintaining the code I submit. For checkout,
that includes explaining how the backend verifies the price and availability
before saving the booking and updating the seat count together.

### Reflection on AI-Assisted Development

AI helped me draft code and investigate problems faster. The poster issue
showed me the value of reproducing a failure and using a regression test to
verify the fix.