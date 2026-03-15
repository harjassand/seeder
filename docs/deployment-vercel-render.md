# Vercel + Render deployment

This repo is ready to deploy with:

- `admin-dashboard` on Vercel
- `student-app` on Vercel
- `control-plane` on Render
- `seed-bridge` on Render

## Branch

Use the deployment branch, not `main`:

```bash
git checkout codex/vercel-render-deploy
```

## Render services

Create Render services from [render.yaml](/Users/jaida/Documents/AI%20Hackathon/NEXUS/seeder/render.yaml) or add them manually.

### `seedling-control-plane`

- Root directory: repo root
- Build command: `npm install && npm run build`
- Start command: `npm --workspace @seedling/control-plane run start`
- Health check: `/api/health`

Set:

```text
CONTROL_PLANE_ALLOWED_ORIGINS=https://your-admin.vercel.app,https://your-student.vercel.app
```

### `seedling-seed-bridge`

- Root directory: repo root
- Build command: `npm install`
- Start command: `npm --workspace @seedling/seed-bridge run start`
- Health check: `/api/health`

Set:

```text
SEED_BRIDGE_ALLOWED_ORIGINS=https://your-student.vercel.app
```

## Vercel projects

Create two separate Vercel projects from the same repo.

### Admin dashboard

- Root directory: repo root
- Framework preset: `Vite`
- Build command: `npm run build:admin`
- Output directory: `apps/admin-dashboard/dist`

Environment variable:

```text
VITE_CONTROL_API_BASE_URL=https://seedling-control-plane.onrender.com
```

### Student app

- Root directory: repo root
- Framework preset: `Vite`
- Build command: `npm run build:student`
- Output directory: `apps/student-app/dist`

Environment variables:

```text
VITE_API_BASE_URL=https://seedling-seed-bridge.onrender.com
VITE_CONTROL_API_BASE_URL=https://seedling-control-plane.onrender.com
VITE_ENABLE_FIXTURE_FALLBACK=false
```

## Domains

You can use provider URLs first:

- `https://your-admin.vercel.app`
- `https://your-student.vercel.app`
- `https://seedling-control-plane.onrender.com`
- `https://seedling-seed-bridge.onrender.com`

If you later buy a domain, a clean layout is:

- `admin.yourdomain.com` -> admin dashboard
- `app.yourdomain.com` -> student app
- `api.yourdomain.com` -> control plane

## Important note about the bridge

The repo describes `seed-bridge` as a local device-side service. Exposing it publicly is possible, but you should sanity-check whether that matches the product architecture you want for production.
