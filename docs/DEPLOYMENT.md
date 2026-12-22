# CampusPulse Deployment Guide (Prepare Only)

This guide covers deploying the CampusPulse MVP to **Render** (Express + Socket.IO API + managed PostgreSQL) and **Vercel** (React + Vite frontend).

> **Note:** All deployment configs are prepared without deploying. Review the simulated-mode safety checks before making the app public.

---

## Architecture

| Component | Platform | Config File | Start / Build Behavior |
| --- | --- | --- | --- |
| PostgreSQL 16 | Render Managed PostgreSQL | [`campuspulse/render.yaml`](../campuspulse/render.yaml) | Managed `campuspulse-db` database |
| Backend API + Socket.IO | Render Web Service (Docker) | [`campuspulse/Dockerfile`](../campuspulse/Dockerfile) | Runs `test:simulated` at build time; runs `node dist/db/migrate.js && node dist/index.js` at container start |
| Frontend Web App | Vercel | [`campuspulse/apps/web/vercel.json`](../campuspulse/apps/web/vercel.json) | Builds `@campuspulse/shared`, runs `test:simulated`, builds Vite app to `dist/` |

---

## Required Environment Variables

### Backend (`campuspulse-api` on Render)

| Variable | Required | Example / Source | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | Auto-injected from `campuspulse-db` | Must start with `postgres://` or `postgresql://`; API fails fast at startup if missing. |
| `JWT_SECRET` | Yes | Render `generateValue: true` (≥16 chars) | Signs JWT access tokens (8h expiry). |
| `QR_SECRET` | Yes (recommended) | Render `generateValue: true` (≥16 chars) | Signs opaque HMAC-SHA256 QR pickup passes; falls back to `JWT_SECRET` if omitted. |
| `CORS_ORIGIN` | Yes | `https://your-app.vercel.app` | Single origin or comma-separated list (trailing slashes trimmed automatically). |
| `SOCKET_ORIGIN` | No | `https://your-app.vercel.app` | Optional override for Socket.IO `/live` origins; defaults to `CORS_ORIGIN`. |
| `OPENAI_API_KEY` | No | `sk-...` | Optional. When unset or unreachable, PulseAI uses deterministic weighted scoring (`source: "deterministic-fallback"`). |
| `NODE_ENV` | Yes | `production` | Set by `render.yaml`. |
| `PORT` | Yes | `4000` (or Render-assigned port) | Health check targets `/health/db`. |

### Frontend (`apps/web` on Vercel)

| Variable | Required | Example | Notes |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `https://campuspulse-api.onrender.com` | Used by both `fetch` API requests and Socket.IO `/live` connections (no trailing slash). |

---

## Step-by-Step Deployment

### 1. Deploy Backend + Managed PostgreSQL on Render

1. Push the repository to GitHub/GitLab.
2. In Render, click **New → Blueprint** and select the repository (pointing to `campuspulse/render.yaml`).
3. Render provisions:
   - **`campuspulse-db`** (PostgreSQL 16)
   - **`campuspulse-api`** (Docker web service using `campuspulse/Dockerfile`)
4. Before triggering the first deploy, set:
   - `CORS_ORIGIN` = your planned Vercel frontend URL (e.g., `https://campuspulse.vercel.app`)
   - `SOCKET_ORIGIN` = same origin (or leave blank to inherit `CORS_ORIGIN`)
   - `OPENAI_API_KEY` = optional
5. During the Docker build stage, the build executes:
   ```sh
   npm run build --workspace=@campuspulse/shared \
     && npm run test:simulated --workspace=@campuspulse/api \
     && npm run build --workspace=@campuspulse/api
   ```
   **Production build gate:** If any simulated integration drops `simulated: true` or `provider: "SIMULATED_<NAME>"`, the Docker build fails immediately.
6. On container start, Render executes:
   ```sh
   node dist/db/migrate.js && node dist/index.js
   ```
   Drizzle migrations run automatically before Express starts listening.
7. Verify backend health:
   - `GET https://<render-url>/health` → `{"status":"ok",...}`
   - `GET https://<render-url>/health/db` → `{"status":"ok","database":"connected",...}`
8. Seed demo data once (via Render Shell on `campuspulse-api`, or locally against the external DB connection string):
   ```sh
   npm run db:seed --workspace=@campuspulse/api
   ```

### 2. Deploy Frontend on Vercel

1. In Vercel, click **Add New → Project** and import the same repository.
2. Set **Root Directory** to `campuspulse/apps/web`.
3. Vercel automatically picks up `apps/web/vercel.json`:
   - Install: `cd ../.. && npm ci`
   - Build: `cd ../.. && npm run build --workspace=@campuspulse/shared && npm run test:simulated --workspace=@campuspulse/api && npm run build --workspace=@campuspulse/web`
   - Output directory: `dist`
   - Rewrites all routes to `/index.html` for React Router SPA navigation.
4. Add environment variable:
   - `VITE_API_URL` = `https://<your-render-service>.onrender.com`
5. Deploy, then verify the final Vercel domain matches `CORS_ORIGIN` (and `SOCKET_ORIGIN` if set) on Render. Update Render env vars and redeploy if the final URL differs (e.g., custom domain or preview URL).

---

## Production Build Gate & Local Verification

Run the exact production build gate locally before pushing:

```bash
cd campuspulse
npm run build:prod
```

Verify the Docker image builds locally (requires Docker daemon running):

```bash
cd campuspulse
docker build -t campuspulse-api .
```

## Post-Deploy Smoke Check

- [ ] `GET /health/db` returns `database: "connected"`.
- [ ] Login page loads with favicon, title, meta description, and visible **SIMULATED** top banner + **"How this demo works"** modal.
- [ ] Logging in as `organiser@campuspulse.demo` (`demo1234`) succeeds with zero CORS errors in DevTools.
- [ ] Opening an event shows **Live** Socket.IO connection (no WebSocket CORS errors).
- [ ] Admin reset works without DB access: `POST /admin/demo/reset` (`ADMIN` token).
