# Next.js frontend

The public landing page lives at `/`. The founder workspace lives at `/app` and uses the existing FastAPI authentication and opportunity pipeline. The legacy HTML entry point remains available on FastAPI.

See the [visual system](DESIGN.md), [design research](../docs/design-research.md), and [browser verification](../docs/design-qa.md) for the redesign handoff.

## Local development

From the repository root, start FastAPI in one PowerShell terminal.

```powershell
uv pip install --python .\.venv\Scripts\python.exe -e .
.\.venv\Scripts\python.exe -m src.agentic_os.api.app
```

Start Next.js in a second terminal.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3000 and create an account in the workspace. The local SQLite database is created at `.data/auth.sqlite3` relative to the backend working directory. Set `AGENTIC_OS_AUTH_DB` to an absolute path on persistent local storage when deploying. Accounts and active browser sessions survive backend restarts when the database file is retained.

For a local demo, set `$env:AGENTIC_OS_DEMO_AUTH = "1"` in the FastAPI terminal before starting the server. This enables the demo sign-in button and the seeded founder login `ahmed@nu.edu.pk` with password `founder123`. Leave the flag off on hosted environments.

## Configuration

Next.js forwards `/api/v1/*` to FastAPI at `http://127.0.0.1:8000`. The public learning module at `/learning` runs in Next.js. Copy `.env.example` to `.env.local` to use a different backend. Set `SITE_URL` to the public origin before building for deployment. The workspace is marked `noindex`.

### Google sign-in

In [Google Auth Platform](https://console.cloud.google.com/auth/clients), create a **Web application** OAuth client for the project. Enter `http://localhost:3000/api/v1/auth/oauth2/google/callback` under **Authorized redirect URIs**.

```powershell
# From the repository root, create a local backend config if one does not already exist.
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Fill in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the root `.env`, then restart FastAPI using the local development command above. The file is ignored by Git. The backend also accepts these settings from its process environment.

Use the same host in the browser and the callback URL. On a hosted site, register its HTTPS URL with the same callback path. For the legacy frontend served directly from FastAPI, register and use that frontend's origin as the callback. The Google button appears once both credentials are configured. If the email is already registered with another sign-in method, use the original login.

### Sessions and deployment

The Next.js workspace uses the FastAPI browser session through the same-origin rewrite. Sessions expire after one hour and sign-out revokes the server-side session. Direct API clients can still get a Bearer token from `POST /api/v1/auth/token`.

In the backend environment, set `AGENTIC_OS_SECURE_COOKIES=1` when terminating HTTPS at a proxy. Set `AGENTIC_OS_JWT_SECRET` to a random secret of at least 32 bytes to keep Bearer tokens valid across backend workers and restarts. Keep the Google credentials and signing secret server-side.

## Production build

```powershell
npm.cmd run build
npm.cmd start
```
