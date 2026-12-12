---
title: Merchant Dashboard
description: Next.js 15 dashboard for payment recovery operations
---

# Merchant Dashboard

The RecoverAI dashboard is a Next.js 15 application providing a merchant-facing UI for payment recovery operations.

## Features

| Feature | Description |
|---------|-------------|
| **Authentication** | Auth.js (NextAuth) with credentials, merchant isolation |
| **Transaction Overview** | Actionable counts, risk distribution, recent activity |
| **Pipeline Diagnosis** | Six-stage walkthrough with evidence |
| **Recovery Management** | Approvals, live execution status, provider confirmation |
| **Audit Log** | Hash-chained events with verification |
| **Demo Page** | Narrated decision framework walkthrough |

## Quick Start

```bash
# From repo root
git clone https://github.com/koustavx08/recoverai.git
cd recoverai
pnpm install

# Database setup
echo 'DATABASE_URL="file:./dev.db"' > packages/database/.env
pnpm db:generate && pnpm db:migrate:deploy

# Build and run
pnpm build
echo "AUTH_SECRET=$(openssl rand -base64 33)" > apps/web/.env.local
pnpm dev:web
```

**Open http://localhost:3000**

## Demo Credentials

| Email | Password | Merchant |
|-------|----------|----------|
| `aurora@recoverai.dev` | `recoverai-demo` | Aurora Merchants |
| `northwind@recoverai.dev` | `recoverai-demo` | Northwind Traders |

## Pages

| Page | Path | Description |
|------|------|-------------|
| **Dashboard** | `/dashboard` | Overview metrics, quick actions |
| **Transactions** | `/dashboard/transactions` | Filterable, paginated table |
| **Diagnosis** | `/dashboard/dashboard/diagnosis/[id]` | Six-stage pipeline detail |
| **Recovery** | `/dashboard/recovery` | Executions, approvals, live status |
| **Audit Log** | `/dashboard/audit-log` | Tamper-evident event log |
| **Demo** | `/dashboard/demo` | Five decision cases narrated |

## Architecture

```
apps/web/
├── app/
│   ├── (dashboard)/          # Authenticated routes
│   │   ├── dashboard/        # Overview + diagnosis
│   │   ├── transactions/     # Transaction table
│   │   ├── recovery/         # Recovery management
│   │   ├── audit-log/        # Audit log viewer
│   │   └── demo/             # Decision framework demo
│   ├── login/                # Auth.js credentials login
│   ├── api/                  # API routes (if any)
│   ├── layout.tsx            # Root layout + providers
│   └── globals.css           # Tailwind + custom styles
├── components/
│   ├── layout/               # AppShell, Sidebar, PageHeader
│   ├── ui/                   # Button, Card, Table, Badge
│   ├── transit/              # Decision visualization
│   └── loading/              # Skeletons
├── lib/
│   ├── auth.ts               # Auth.js config
│   ├── db.ts                 # Prisma client
│   └── *.ts                  # Domain logic
└── middleware.ts             # Auth protection
```

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 (App Router) |
| Auth | Auth.js (NextAuth) v5 |
| Database | SQLite (Prisma) / PostgreSQL |
| Styling | Tailwind CSS |
| Language | TypeScript (strict) |
| Validation | Zod |

## Security

- **Nonce-based CSP** — Unique nonce per request
- **Merchant isolation** — `merchant_id` enforced on all queries
- **HttpOnly cookies** — Session tokens not accessible to JS
- **CSRF protection** — Auth.js built-in
- **Strict TypeScript** — No `any`, exhaustive matching

## Deployment

### Vercel (Recommended)

1. Push to GitHub
2. Import in Vercel
3. Set environment variables:
   ```bash
   AUTH_SECRET=...
   AUTH_TRUST_HOST=true
   DATABASE_URL=postgresql://...
   AI_API_KEY=...  # Optional
   AI_MODEL=...
   ```
4. Deploy

### Docker

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install --prod
COPY . .
RUN pnpm build
EXPOSE 3000
CMD ["pnpm", "start"]
```

## Development

```bash
# Dashboard only (fast)
cd apps/web && pnpm dev

# With database browser
pnpm db:studio  # http://localhost:5555

# Type check
pnpm typecheck

# Lint
pnpm lint

# Tests
pnpm test
pnpm test:e2e
```

## Customization

### Theming

Edit `apps/web/tailwind.config.ts`:

```typescript
theme: {
  extend: {
    colors: {
      primary: { /* your brand colors */ },
    },
  },
}
```

### Adding Pages

1. Create `app/(dashboard)/new-page/page.tsx`
2. Add to `components/layout/sidebar.tsx` navigation
3. Create components in `components/`

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "Invalid credentials" | Run `pnpm db:migrate:deploy` to seed demo users |
| Build fails | `pnpm clean && pnpm build` |
| Port 3000 in use | `PORT=3001 pnpm dev:web` |
| Database locked | `rm packages/database/prisma/dev.db && pnpm db:migrate:deploy` |
| Auth errors | Check `AUTH_SECRET` in `.env.local` |