# Eventide architecture

## Frontend boundaries

| Area | Responsibility |
| --- | --- |
| `app/` | Composes routes and lazy-loaded workspaces. Owns theme preference, sign-in state, session expiry, and history navigation. |
| `features/auth/` | Portal tabs, sign-in and registration, credential inputs, and authentication requests. |
| `features/events/` | Event discovery, filters, results, cards, price and availability display, and the featured carousel. |
| `features/bookings/` | Checkout quotes, demo booking requests, ticket history, cancellation, and hiding cancelled history. |
| `features/profile/` | Profile data, shared profile validation, organizer setup, and attendee profile editing. |
| `features/admin/` | Event editing, link import, image preview and upload, and deletion confirmation. |
| `components/` | Shared presentation. Layout handles workspace navigation, and UI components expose typed props for inputs, buttons, feedback, and dialogs. |
| `services/` | Same-origin HTTP requests, bearer credentials, cancellation, timeout, fallback messages, response guards, and browser session storage. |
| `styles/` | Existing Eventide theme tokens, shared glass surfaces, motion, responsive offsets, and focus styles. |

Domain types live with their feature. Account role is shared. Feature APIs validate untrusted JSON at their boundary. The HTTP client returns `unknown` after transport parsing and hands validation to the caller that knows the response shape. JSON payloads and binary image uploads share the same client. Browser-generated multipart boundaries are supported when a service sends `FormData`.

```mermaid
flowchart LR
    UI[Feature page] --> Hook[Feature hook or form]
    Hook --> Endpoint[Typed feature API]
    Endpoint --> HTTP[Shared HTTP client]
    HTTP --> Controller[FastAPI route]
    Controller --> Rules[Service]
    Rules --> Repository[SQLAlchemy repository]
    Repository --> DB[(PostgreSQL)]
    Rules --> Media[(Event media)]
```

`useResource` aborts superseded reads and ignores any result from an aborted request. Discovery keeps the typed search draft separate from the submitted filter. The loading state retains existing cards during refresh and disables booking actions until the fresh result arrives. Mutation forms use `useSubmission` to acquire a synchronous lock before rendering a disabled control. Failed booking writes require user review. The client never retries them automatically.

## Routing and authentication

The browser uses regular links for `/user/home`, `/user/tickets`, `/user/profile`, `/admin/login`, and the organizer workspace. The History API handles normal in-app clicks and back/forward traversal. The index page is the user portal, and `/user/login` continues to open it. Reloading a protected user page preserves its destination across sign-in. Organizer login still routes first-time organizers to `/admin/profile`.

The login API issues a signed JWT. The client stores the session in `localStorage` so same-origin tabs can share it. An existing tab migrates its `sessionStorage` session when it loads the updated app and there is no shared session record. Storage events synchronize sign-in, profile completion, sign-out, and expiry across open tabs. The expiry timer uses the duration from the API. Older sessions without a stored expiry expire on an API 401. A response from a superseded sign-in cannot sign out a newer session. FastAPI validates the token and reads the current user and role from the database on protected requests.

## Backend responsibilities

Routes use dependency injection for the SQLAlchemy session and current account. They validate request bodies and map known exceptions to HTTP responses. Services coordinate transactional inventory, booking lifecycle, event imports, and media storage. Repositories own queries and atomic writes. Media bytes remain in the configured filesystem directory, with URLs in PostgreSQL. Event image upload verifies the size, allowed type, and file signature before writing it. Replacing a poster updates the event under a row lock and removes the prior file after commit.

Booking locks the event, checks start time, availability, and price, and records the stored price snapshot in the same transaction as the inventory change. A conditional write also protects the seat decrement when a database lacks row locks. Cancellation uses the same lock order as event archiving, updates confirmed bookings once, and restores inventory in the transaction. Archiving retains history and cancels confirmed bookings.

## Compatibility and deployment

Existing endpoints, request bodies, successful response shapes, bearer authentication, and Alembic migrations were retained. The current frontend supplies optional preconditions on two writes. Older clients can omit both.

| Request | Optional header | Behavior |
| --- | --- | --- |
| `POST /api/events/{id}/book` | `X-Eventide-Expected-Price` | A changed unit price yields 409 without creating a booking. The frontend reloads the event and asks the user to review it. |
| `PUT /api/events/{id}` | `X-Eventide-Expected-Seats` | Editing metadata preserves intervening stock changes. An explicit seat edit based on stale data yields 409. |

Validation errors still return a `detail` array with field location, type, and a safe message. Raw request values and validation context are omitted. API responses use `Cache-Control: no-store`. The Vite proxy and production reverse proxy keep bearer requests same-origin. The production server serves the SPA entry document for direct client routes.

Authenticated JSON is rendered as text. The importer validates each redirect destination and connects to an address it has checked. Tests supply synthetic outbound responses and verify metadata parsing and relative asset resolution. Deployment-level rate limiting, HTTPS configuration, and a coordinated migration to HttpOnly cookies are tracked in the [refactoring report](REFACTORING_REPORT.md).
