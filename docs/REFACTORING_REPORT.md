# Eventide refactoring report

Verified on 12 December 2026 with Node.js 26.13.0, Python 3.14.4, PostgreSQL 18, and Google Chrome 158 using synthetic test records.

## Executive summary

Eventide now has separate discovery, booking, profile, authentication, and organizer features. The existing frontend branding, theme palette, artwork, event accents, and demo checkout are retained. The refactor adds URL-based workspace navigation, cancellable reads, accessible dialogs, consistent form controls, and a shared API client. Backend changes tighten validation, prevent stale quotes and stock edits from committing, and preserve the existing database schema.

## Original findings

| Area | Finding |
| --- | --- |
| Page ownership | `HomePage.tsx` contained 1,583 lines spanning the user and organizer workspaces, independent operations, and several presentation components. |
| Transport | `api.ts` contained 480 lines combining endpoint definitions, validation, bearer storage, and success/error handling. Uploads used a separate path that missed centralized session expiry. |
| App shell | `App.tsx` provided theme and session management while local screen state drove the user workspace. Browser history could diverge from the active screen. |
| Forms | Login, registration, profile, and event creation repeated labels, styles, rules, and loading behavior. |
| Accessibility | Checkout lacked focus containment and restoration. Destructive confirmation was inconsistent. Responsive overflow affected organizer actions, and small carousel indicators were difficult to target. |
| Correctness | Slow searches could replace newer results. Invalid quantities could display totals. The API reported a session lifetime ten times the JWT duration. A stale edit could overwrite fresh seat availability. |
| Tooling | The frontend had baseline TypeScript checks and Oxlint but no shared formatting command, standalone type-check script, or browser verification. |

Baseline validation passed 37 frontend tests and 66 backend tests. The frontend lint and production build passed. The original screenshots contained eight layout failures out of 176 checks. These were the organizer create and edit views at 320px and 360px in both themes.

## Architecture before and after

```text
Before                              After
frontend/src/                       frontend/src/
  App.tsx                             app/             Composition, navigation, session, theme
  HomePage.tsx                        features/        Auth, events, bookings, profile, admin
  LoginScreen.tsx                     components/      Shared controls and layout
  api.ts                              services/        HTTP, session, response guards
  index.css                           hooks/           Shared lifecycle and submission logic
  Profile and checkout files          styles/          Theme, base, interaction, and motion
  Tests beside application files      tests/           Vitest and Testing Library
                                    frontend/e2e/      Browser journeys and snapshots

backend/app/                        backend/app/
  api/, services/, repositories/      api/             Routes, authorization, safe errors
  models/, schemas/, core/            services/        Inventory and media workflows
                                      repositories/    Queries and conditional writes
                                      models/, schemas/, core/   Models, validation, limits
```

`App.tsx` is 73 lines and composes the session, theme, and lazy workspace chunks. The 399-line login screen became a 121-line composer with separate form, layout, artwork, authentication action, and portal tab components. Discovery and administration now have 112-line and 109-line page components. `index.css` is a 10-line Tailwind entry with separate theme, base, shared component, focus, and motion styles.

The same-origin HTTP client handles authentication, timeouts, cancellation, binary and JSON payloads, network failures, and controlled errors. Feature APIs own response validation and contracts. The event list remains visible during refresh. Older reads are aborted, and the checkout review fetches current terms before accepting a new attempt after an inventory or price conflict.

## SOLID in the implementation

| Principle | Example |
| --- | --- |
| Single responsibility | `checkoutQuote` calculates a quote. `useCheckout` manages requests and recovery. `BookingCheckout` renders the dialog and controls. |
| Open/closed | `EventList` composes cards using `renderActions`. The organizer supplies Edit and Delete, and discovery supplies a booking action. The cards can render additional actions through the same slot. |
| Liskov substitution | `useResource(load, initialData)` accepts loaders with the same abort and fulfillment contract. Discovery, profile, and ticket history exchange loaders while the cancellation and stale-result behavior stays consistent. |
| Interface segregation | Profile, event, and booking APIs describe their own request and response types. Checkout receives a focused event, quantity, payment selection, and callbacks. |
| Dependency inversion | Feature UI depends on typed API methods and the FastAPI route layer uses injected account and session dependencies. Domain decisions live in services and pure functions. |

Two examples from the feature entry points:

```tsx
// Discovery supplies an action to the event list.
renderActions={(event) => (
  <BookTicketsButton busy={isPending || isLoading} event={event} now={now} onBook={open} />
)}

// Checkout determines whether the server should be called.
const quote = checkoutQuote(quantity, event.ticket_price, event.seats_available)
if (!quote.valid) return
```

Reusable UI includes Button, labeled input/select/textarea fields, PasswordInput, FeedbackToast, ThemeToggle, StatusPanel, Dialog, and ConfirmDialog. Shared hooks handle reads, pending submissions, media queries, and the next event start. The feature hooks own event filters, onboarding mutations, image editing, and checkout.

## File changes

| Change | Files and areas |
| --- | --- |
| Moved and split | `App.tsx` into `src/app/`. `HomePage.tsx` into the event, booking, admin, and profile feature pages. `LoginScreen.tsx` into `features/auth/`. Checkout and profile components moved into their feature folders. `FeedbackToast`, `ThemeToggle`, and `EventPassArtwork` moved to `components/ui/`. |
| Replaced | Flat `api.ts` with feature APIs, a shared HTTP client, runtime guards, and session management. Whole-page styling was split into `src/styles/` modules and a Tailwind entry. |
| Created | Shared workspace and form components, focused hooks, new frontend regression tests, a Playwright runner with a disposable backend fixture, backend response error handling and event media service, and a PostgreSQL concurrency test. |
| Modified | Backend auth, event, and booking routes, related services and repositories, DTOs, and their tests. Frontend package scripts, lockfile, Vite, TypeScript, and Oxlint configurations. Project documentation and ignore rules. |
| Removed | Replaced monolithic source files and unused starter assets `hero.png`, `react.svg`, `vite.svg`, `public/icons.svg`, and `public/favicon.svg`. |
| Test moves | The existing App, API, toast, and home-page tests moved to `src/tests/`. Home-page coverage now runs through the separate user and organizer workspaces. |

## UI and accessibility

The [UI and UX audit](UI_UX_AUDIT.md) records each issue, its priority and impact, and whether it needed a visual change. Changes include form labels and autocomplete, password visibility, accessible select and checkout controls, larger carousel targets, reduced-motion behavior, confirmation dialogs, responsive wraps, and navigation focus. The browser test caught a notification intercepting mobile navigation and a carousel accessible name that omitted its visible label. The refactor addresses both in the shared notification and carousel components.

Before/after captures use matching synthetic fixtures. The 11 states are user login, registration, discovery, checkout, My Tickets, user profile, profile edit, admin login, admin profile setup, admin event management, and event editing. Each was captured in light and dark themes at 390px and 1440px. The same states were checked at all eight requested widths. The browser run writes evidence to `frontend/test-results/browser/`.

The application retains the original dollar display as the USD default because the brief and stored/API price models contain no verified deployment currency. `VITE_TICKET_CURRENCY=INR` enables Indian rupee formatting for a confirmed INR dataset. Existing prices remain as stored. The audit’s proposed poster cropping and compact organizer layout remain design proposals.

## Security and privacy

- FastAPI checks the current account’s database role for organizer operations and enforces booking ownership. Authentication validates signature and expiry, and protected responses are marked `no-store`.
- Validation responses omit raw inputs and exception context. The client surfaces documented public errors or a controlled fallback. Event images are checked for allowed file type, size, and signature. Public event import preserves redirect validation, address pinning, timeouts, and content limits, and now resolves relative media from the final page URL.
- Booking preserves the authoritative price snapshot, uses a stock check in the transaction, and protects cancellation against duplicate seat restoration. The browser blocks duplicate in-flight submissions and asks the user to check ticket history when the outcome of a write is uncertain.
- The bearer token remains in tab-scoped `sessionStorage` for compatibility. Sign-out clears this tab’s credential, while the server trusts issued tokens through their expiry. A coordinated migration to server-managed HttpOnly, Secure, SameSite cookies would reduce exposure to scripts and should include CSRF protections. HTTPS and public request rate limits belong at deployment. [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
- The original Python environment's advisories affected pip and pytest. The project raised the pytest test-dependency minimum to 9.0.3. The fresh environment used pip 26.3.1 and pytest 9.2.0. The registries cover published dependencies. The first-party package is outside their advisory data.

## Performance measurements

Vite output sizes use decimal kB. The baseline frontend bundled the workspaces into the sign-in entry. The refactor loads workspace code after navigation.

| Production build asset | Original raw | Refactored raw | Original gzip | Refactored gzip |
| --- | ---: | ---: | ---: | ---: |
| Sign-in entry JavaScript | 283.20 kB | 252.87 kB | 83.15 kB | 79.25 kB |
| All emitted JavaScript chunks | 283.20 kB | 298.62 kB | 83.15 kB | 96.03 kB |
| Stylesheet | 60.34 kB | 60.79 kB | 9.60 kB | 9.86 kB |

The sign-in JavaScript entry is 30.33 kB smaller before compression and about 4.7% smaller with gzip. Total emitted JavaScript increased as accessibility and recovery behaviors moved into lazy-loaded features. The build output shows the entry payload and lazy chunks independently.

The carousel gives the initial poster high loading priority. Event cards lazy-load images. The event lists schedule a single timer for the next event start, and the carousel cleans up its timer as interaction and results change. The asset measurements describe transfer size. Browser execution time, production latency, LCP, and memory were outside the measured scope.

## Verification results

| Check | Result |
| --- | --- |
| Locked frontend dependency install | `npm ci` passed |
| Frontend automated tests | 60 passed, 0 failed across 6 files |
| Frontend static checks | Oxlint, strict TypeScript, and Prettier passed |
| Production bundle | `npm run build` passed |
| Backend unit and API tests including PostgreSQL concurrency | 73 passed, 0 failed |
| PostgreSQL migrations | Applied all seven migrations to a disposable PostgreSQL 18 instance and verified `0007_archive_events` as head |
| Chrome | User and organizer browser journeys passed |
| Visual and layout | 44 matched screenshots per version. All 176 final layout checks passed with zero horizontal overflow. |
| Automated accessibility | 6 axe scans with zero violations. Contrast and label checks marked for manual review are retained in the evidence. |
| Dependency advisories | Final npm audit reported zero known vulnerabilities. pip-audit reported zero for the 44 published packages in the fresh Python environment. |

The browser used real application HTTP requests for registration, both sign-in paths, profile setup and editing, search, booking, cancellation, clearing history, image upload, and event creation, editing, and archiving. It also exercised browser Back and Forward, a protected reload, a server-denied session, a recoverable read error, modal focus and Escape, keyboard portal and carousel actions, theme switching, and controlled metadata import. Remote import transport was supplied with a deterministic HTML and image fixture. No third-party live page or payment provider was involved.

## Remaining work

- Run a manual screen-reader review and exercise these journeys in Safari and Firefox. Axe identified contrast and label checks that still need manual review. Compare text and focus contrast on a wider sample of user-provided poster images.
- Coordinate session-cookie migration, TLS and deployment limits before public exposure. If a future deployment needs cross-tab or network-retry booking deduplication, add persisted idempotency keys to the API.
- Measure large-inventory payloads and image delivery on production-like traffic before adding pagination, thumbnails, or more caching.
- Review the Starlette TestClient deprecation when the upstream test transport migration is ready. It appeared in the baseline and final Python runs.

## Git diff summary

The project directory is untracked in the enclosing Git repository, so a normal diff for this directory is empty. The counts below come from a Git diff between the saved original source and the final workspace. Generated output, dependency directories, environment files, and pre-existing user assets are excluded.

The snapshot diff reports **140 files changed, 7042 insertions(+), 4498 deletions(-)**. Git classified 90 paths as added, 30 as modified, 14 as deleted, and 6 as renames at 50% similarity. Replaced monoliths appear as a deletion and several additions. The evidence archive contains the path-by-path inventory.

The matching screenshots, responsive measurements, automated accessibility results, advisory summaries, and file inventory are in the working copy at `frontend/test-results/eventide-visual-verification.zip`.
