---
title: Dashboard Deployment
description: Run the dashboard in production on your own server or on Vercel
---

# Dashboard Deployment

The dashboard is a Next.js app (`apps/web`) that stores its data in a SQLite file. Where that file lives decides how you deploy it:

| Option | Data | Good for |
| --- | --- | --- |
| [Your own server](#your-own-server) | Persists on disk | Real use |
| [Vercel](#vercel) | Lost whenever an instance restarts | Demos and previews |

## Requirements

- Node.js 22.13 or later (the database uses the built-in `node:sqlite`)
- pnpm (the version is pinned in the root `package.json`)

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `AUTH_SECRET` | Yes | Signs session cookies. Generate with `openssl rand -base64 32`. Keep it the same across deployments, or every session is invalidated. |
| `DATABASE_URL` | Yes in production | Must be a `file:` URL, e.g. `file:/var/lib/recoverai/recoverai.db`. Other database URLs are rejected. |
| `AUTH_TRUST_HOST` | With `next start` | Set to `true` |
| `AI_API_KEY`, `AI_MODEL` | No | Use Claude for diagnosis and strategy. Without them, both stages use deterministic rules. |
| `DEMO_USER_PASSWORD` | No | In production, the two demo logins exist only when this is set. Leave it unset for real deployments. |

The dashboard validates its configuration when it loads it, and reports every problem it finds rather than just the first. See [Environment Variables](/cli/env-vars) for the full list.

You don't need to run migrations yourself: the dashboard creates the database file if it doesn't exist and applies any pending migrations the first time it opens it.

## Your own server

```bash
git clone https://github.com/koustavx08/recoverai.git
cd recoverai
pnpm install --frozen-lockfile
pnpm build

export NODE_ENV=production
export DATABASE_URL=file:/var/lib/recoverai/recoverai.db
export AUTH_SECRET=...            # openssl rand -base64 32
export AUTH_TRUST_HOST=true

pnpm --filter @recoverai/web start   # serves on port 3000
```

Make sure the directory in `DATABASE_URL` exists and is writable by the process. Put the server behind a reverse proxy that terminates HTTPS: session cookies are only secure over HTTPS.

### Create logins

There is no sign-up page. Create each login with the CLI, pointed at the same database file:

```bash
DATABASE_URL=file:/var/lib/recoverai/recoverai.db \
  pnpm recoverai user add --email ops@example.com --merchant mer_aurora_retail
```

The password is printed once. Each login can see exactly one merchant's data. To reset a password and clear a lockout, use `user reset-password`. See [`recoverai user`](/cli/commands/user).

### Back up

The database is a single SQLite file in WAL mode. Copy the `.db` file together with its `-wal` and `-shm` files while the app is stopped, or use `sqlite3 recoverai.db ".backup backup.db"` while it runs. Keep a copy of the head hash printed by `recoverai audit verify` outside the server too; see [Audit Log](/guide/audit-log).

## Vercel

Import the repository in Vercel and use these project settings:

| Setting | Value |
| --- | --- |
| Root Directory | `apps/web` |
| Framework Preset | Next.js |
| Build Command | `pnpm --filter @recoverai/web... build` |

The build command builds the workspace packages the dashboard depends on, then the dashboard itself. A plain `next build` fails, because the dashboard imports those packages from their built output. `next.config.ts` traces the database migrations, sample data and demo scenarios into the deployment, so the server functions can read them.

Set the environment variables above. The only writable location on Vercel is `/tmp`, so use:

```bash
DATABASE_URL=file:/tmp/recoverai.db
```

**Data on Vercel doesn't last.** Each function instance gets its own empty `/tmp`, and it's wiped when the instance is recycled. Every new instance starts a fresh, migrated database. That means:

- Logins created with `recoverai user add` won't exist on the deployment. Set `DEMO_USER_PASSWORD` instead: the demo logins are created again on sign-in.
- Ingested data, approvals and audit events can disappear at any time, and different requests may see different data.
- The bundled sample data is loaded on demand, so the demo pages keep working.

Use Vercel for demos and previews. For real data, run it on your own server.

## Checklist

- [ ] `AUTH_SECRET` set, long and random, and stored safely
- [ ] `DATABASE_URL` points to a writable `file:` path that persists
- [ ] `DEMO_USER_PASSWORD` unset, unless this is a demo
- [ ] Logins created with `recoverai user add`
- [ ] HTTPS in front of the app
- [ ] Database file backed up, and the audit head hash kept somewhere else
