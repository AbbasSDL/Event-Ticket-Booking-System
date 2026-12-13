# Deploy Eventide on Render and Vercel

Deploy the FastAPI backend on Render first, then use its HTTPS URL to configure the Vercel frontend. Both services build from the same Git repository. The steps below use `main` as the production branch and Neon for PostgreSQL, which matches the repository’s database configuration.

```mermaid
flowchart LR
    Browser --> Vercel["Vercel · React / Vite"]
    Vercel -->|/api and /media| Render["Render · FastAPI"]
    Render --> Neon[(Neon PostgreSQL)]
    Render --> Disk[(Event image files)]
```

## 1. Prepare PostgreSQL

1. Publish the branch you plan to deploy to a Git provider that both dashboards can access.
2. In Neon, create or select the production branch, database, and role. For a new database, use a role that can create and alter the application tables.
3. Open **Connect** and select that branch, database, and role. Copy the URL with **Connection pooling** enabled for `DATABASE_URL`. Turn pooling off and copy the direct URL for `DATABASE_URL_UNPOOLED`. Preserve the TLS parameters from Neon. Eventide accepts the original `postgresql://` URLs. [Neon connection setup](https://neon.com/docs/connect/connect-from-any-app)

If you use Render Postgres, create the database in the same Render region and account as the web service. Set `DATABASE_URL` to its **internal** connection URL. Leave `DATABASE_URL_UNPOOLED` unset when using this direct connection. Use the **external** connection URL for database tools run from your workstation. [Render Postgres connection setup](https://render.com/docs/postgresql-creating-connecting)

### Move existing data before the first deploy

For a fresh install, Alembic creates the schema during the first Render deploy. To bring over an existing Eventide database, restore its schema and data into an empty target before that deploy. This preserves the `alembic_version` table so Alembic can apply any pending revisions. Pause writes when taking the final database and image backups if the source is live.

On a trusted workstation, set `EVENTIDE_SOURCE_POSTGRES_URL` and `EVENTIDE_TARGET_POSTGRES_URL` to the source and target direct PostgreSQL URLs. Set `EVENTIDE_DUMP_FILE` to a new file path in a private directory outside the repository.

```bash
pg_dump --format=custom --dbname="$EVENTIDE_SOURCE_POSTGRES_URL" --file="$EVENTIDE_DUMP_FILE"
pg_restore --single-transaction --no-owner --no-privileges \
  --dbname="$EVENTIDE_TARGET_POSTGRES_URL" "$EVENTIDE_DUMP_FILE"
```

For existing posters, also copy the `events/` folder from the old `MEDIA_DIRECTORY` (by default `backend/media/`) once the Render disk is mounted. Use the service’s SSH details and copy the folder into `/var/data/eventide-media/` so each `/media/events/<filename>` URL still resolves. [Neon dump and restore](https://neon.com/docs/import/migrate-from-postgres) · [Render disk file transfer](https://render.com/docs/disks#transferring-files)

## 2. Deploy the FastAPI backend on Render

In the Render dashboard, choose **New → Web Service** and connect the repository. For a deployment that keeps uploaded posters, choose a paid web service, select a region near the database, and enter these settings. Render runs all three commands from `backend/`. [Render web service setup](https://render.com/docs/web-services) · [Monorepo settings](https://render.com/docs/monorepo-support)

| Setting | Value |
| --- | --- |
| Name | A unique name such as `eventide-api` |
| Branch | `main` |
| Root Directory | `backend` |
| Language | Python 3 |
| Build Command | `python -m pip install .` |
| Pre-Deploy Command | `alembic upgrade head` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port "$PORT"` |
| Health Check Path | `/openapi.json` |

Under **Advanced**, add a persistent disk with mount path `/var/data/eventide-media`. Add the environment variables below in the service’s **Environment** settings or during creation. Generate the JWT secret with `openssl rand -hex 32` and enter the output as `JWT_SECRET_KEY`. Store the database URLs and JWT secret in Render and keep `backend/.env` out of Git. [Render environment variables](https://render.com/docs/configure-environment-variables) · [Render persistent disks](https://render.com/docs/disks)

| Variable | Value |
| --- | --- |
| `PYTHON_VERSION` | `3.14.10` is a compatible pin. Render requires a full patch version when you set this variable. [Render Python versions](https://render.com/docs/python-version) |
| `DATABASE_URL` | Required. Use the pooled Neon URL for the running API. |
| `DATABASE_URL_UNPOOLED` | Use the direct URL for Alembic. It must point to the same database as `DATABASE_URL`. If omitted, Alembic uses `DATABASE_URL`. |
| `JWT_SECRET_KEY` | Required by both the API and Alembic settings. Use a random value of at least 32 characters. Keep it stable across deploys to preserve sessions. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Optional. Defaults to `30`. |
| `MEDIA_DIRECTORY` | `/var/data/eventide-media`, the disk mount path. The API writes uploaded posters under `events/` and serves them under `/media/events/`. |

Deploy the service. In **Deploys**, confirm that Alembic succeeds before Uvicorn starts. Open `/openapi.json` on the public `onrender.com` URL and check for HTTP `200` with a JSON response. This health check verifies that FastAPI is serving requests. Sign-in in step 4 verifies database access. Copy the service’s HTTPS origin for Vercel. [Render deploy stages](https://render.com/docs/deploys) · [Render HTTP health checks](https://render.com/docs/health-checks)

A Render disk is available to one running instance. Deploys with a disk briefly interrupt service during the instance swap. Keep database and media backups together because PostgreSQL stores the image URLs and the disk stores the files. [Render disk limitations](https://render.com/docs/disks#disk-limitations-and-considerations)

### Render Free for a demo

Keep the same build and health check settings. Leave **Pre-Deploy Command** empty, set `MEDIA_DIRECTORY=/tmp/eventide-media`, and use this **Start Command**. It creates the media directory and runs Alembic before starting Uvicorn.

```bash
mkdir -p "$MEDIA_DIRECTORY" && alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port "$PORT"
```

The demo keeps users, events, and bookings in PostgreSQL. Render Free discards uploaded images when the service restarts, redeploys, or spins down. It also spins down after 15 minutes of inactivity, so a cold start can outlast the frontend’s 15-second timeout on ordinary API requests. [Render Free limits](https://render.com/docs/free)

## 3. Deploy the React frontend on Vercel

Create `frontend/vercel.json` with the configuration below. Replace `https://eventide-api.onrender.com` in both destinations with the actual Render HTTPS origin, without a trailing slash. Commit the file and push it to the branch Vercel will deploy. [Vercel external rewrites](https://vercel.com/docs/routing/rewrites) · [Vite SPA routing on Vercel](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://eventide-api.onrender.com/api/:path*"
    },
    {
      "source": "/media/:path*",
      "destination": "https://eventide-api.onrender.com/media/:path*"
    },
    { "source": "/user/:path*", "destination": "/index.html" },
    { "source": "/admin/:path*", "destination": "/index.html" }
  ]
}
```

The browser calls `/api` and `/media` on its own Vercel origin. Vercel forwards those requests to Render and serves `index.html` for direct navigation or refresh on client routes such as `/user/tickets` and `/admin/login`. The root page and built assets are served from `dist/`. FastAPI sends `Cache-Control: no-store` on `/api/` routes. Preserve that header’s behavior when configuring Vercel caching. [Vercel caching for external rewrites](https://vercel.com/docs/routing/rewrites#caching-rewrites-to-external-origins)

In Vercel, choose **Add New → Project** and import the same repository. Set the root directory during import. For an existing project, update **Settings → Build and Deployment**. The install command uses the committed `package-lock.json`. [Vercel build settings](https://vercel.com/docs/builds/configure-a-build) · [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

| Setting | Value |
| --- | --- |
| Framework Preset | Vite |
| Root Directory | `frontend` |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Node.js Version | `26.x` |
| Production Branch | `main` under **Settings → Environments → Production → Branch Tracking** |

The frontend has one optional deployment variable. Set `VITE_TICKET_CURRENCY` under **Settings → Environment Variables → Production** if the stored ticket prices use a currency other than the default `USD`. For example, use `INR` for prices already stored in rupees. This changes display formatting only. Vite embeds `VITE_` values in the browser bundle, so keep them public. `EVENTIDE_API_TARGET` applies to the local Vite dev proxy. Redeploy after changing a Vercel environment variable. [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables) · [Vercel production branch](https://vercel.com/docs/git#production-branch)

Deploy and copy the stable production domain shown by Vercel. Previews built with the same `vercel.json` send API and media requests to the same Render service. Use a separate Render service and database in the rewrite destinations when using previews to test writes against staging data.

## 4. Verify the live deployment

Substitute your actual Render and Vercel origins and run these requests.

```bash
EVENTIDE_RENDER_ORIGIN='https://eventide-api.onrender.com'
EVENTIDE_WEB_ORIGIN='https://eventide-web.vercel.app'

curl -sS -D - -o /dev/null "$EVENTIDE_RENDER_ORIGIN/openapi.json"
curl -sS -i "$EVENTIDE_WEB_ORIGIN/api/auth/profile"
curl -sS -D - -o /dev/null "$EVENTIDE_WEB_ORIGIN/user/tickets"
curl -sS -D - -o /dev/null "$EVENTIDE_WEB_ORIGIN/admin/login"
```

Expect `200` with JSON from Render’s OpenAPI path, `401` with FastAPI JSON and `Cache-Control: no-store` for the unauthenticated profile request, and `200` with HTML for both client routes. In the browser, open the Vercel site, register a test attendee, and sign in. This exercises the database and confirms the API proxy handles POST requests and bearer authentication.

### Set up the first organizer

Public registration creates an attendee account. Register a separate account for the intended organizer. Have an authorized database administrator run this query on the database used by the API. Use Neon’s **SQL Editor** on the same branch or connect with the **PSQL Command** on the Render Postgres **Info** page. Substitute the organizer’s verified registration email. The query should return one row with role `admin`.

```sql
UPDATE users
SET role = 'admin'
WHERE email = lower('organizer@example.com')
  AND role = 'user'
RETURNING id, email, role;
```

Sign out of the organizer’s existing session, visit `/admin/login` on the Vercel site, and sign in again. Complete the organizer profile if prompted.

### Verify events, media, and tickets

1. As the organizer, create a test event with a future start time and at least two seats. Upload a JPEG, PNG, or WebP file up to 5 MiB.
2. Open the poster URL under `/media/events/` on the Vercel domain and confirm it returns the image. For the disk-backed setup, restart the Render service before launch and request the same path on the Render origin to confirm the file survives.
3. As the test attendee, find the event and book a ticket with demo Card or UPI. Verify it appears under **My Tickets** after a refresh. Cancel before the event starts and confirm the seat becomes available again.

## Redeploy and roll back

- With Git auto-deploy enabled, push or merge to the configured branch. When a frontend change depends on a new API or schema, verify the Render deploy and migrations before releasing the matching frontend build. [Render automatic deploys](https://render.com/docs/deploys#automatic-deploys) · [Vercel Git deployments](https://vercel.com/docs/git)
- For a Python version or dependency change, rebuild and redeploy the Render service. For a Vercel rewrite change, commit the change to `frontend/vercel.json` and deploy that revision. Run the HTTP and browser checks after each production release. [Applying Render environment changes](https://render.com/docs/configure-environment-variables)
- To restore an earlier build, use Render’s **Deploys → Rollback** or Vercel’s **Instant Rollback**. Code rollbacks leave the current database and media files in place. Check compatibility between the target build and the current schema before rolling back. [Render rollbacks](https://render.com/docs/rollbacks) · [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Render cannot find `pyproject.toml` or import `app.main` | Set **Root Directory** to `backend` and use the documented build and start commands. |
| Render reports no open port or an unhealthy instance | Bind Uvicorn to `0.0.0.0` and `$PORT`. Use `/openapi.json` for the HTTP check. Inspect the deploy log for migration or startup errors. |
| Render migrations fail or sign-in reports a missing table | Confirm both database URLs point to the same branch and database. Use the direct URL with the original TLS options for Alembic and check the migration logs before redeploying. |
| Vercel reports `EBADENGINE` or misses Vite or TypeScript | Confirm Node.js is `26.x`, the root is `frontend`, and `npm ci` installs development dependencies for the build. |
| Frontend loads but `/api/auth/profile` returns HTML or a Vercel 404 | Check that the deployed commit includes `frontend/vercel.json` and both upstream destinations preserve their original prefixes. Compare with the profile response on the Render origin. |
| Client links work in the app but refresh returns 404 | Check that `/user/:path*` and `/admin/:path*` rewrite to `/index.html` in the active Vercel deployment. |
| An uploaded poster is missing after redeploy | Check the disk mount, `MEDIA_DIRECTORY`, and stored `/media/events/` URL. Restore the matching file from backup or upload a replacement using the organizer portal. |
| The first request times out on Render Free | Open the Render `/openapi.json` URL and wait for `200` with JSON, then try loading the page again. For a timed-out write, check whether it completed before repeating it. |
