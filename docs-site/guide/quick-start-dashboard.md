---
title: Quick Start (Dashboard)
description: Set up and run the RecoverAI merchant dashboard
---

# Quick Start: Dashboard

The RecoverAI dashboard is a Next.js 15 application with Auth.js authentication, providing a merchant-facing UI for payment recovery operations.

## Prerequisites

- Node.js 22.13+
- pnpm
- The full project cloned and dependencies installed

## 1. Set Up the Database

```bash
# From the repo root
echo 'DATABASE_URL="file:./dev.db"' > packages/database/.env
pnpm db:generate && pnpm db:migrate:deploy
```

This creates `packages/database/prisma/dev.db` with the schema and seeds demo data.

## 2. Configure Authentication

```bash
# Generate a secure auth secret
echo "AUTH_SECRET=$(openssl rand -base64 33)" > apps/web/.env.local
```

Or use the Auth.js CLI:
```bash
cd apps/web && npx auth secret
```

## 3. Build and Run

```bash
# From repo root
pnpm build
pnpm dev:web
```

The dashboard starts at **http://localhost:3000**.

## 4. Sign In

Use the demo credentials:

| Email | Password | Merchant |
|-------|----------|----------|
| `aurora@recoverai.dev` | `recoverai-demo` | Aurora Merchants |
| `northwind@recoverai.dev` | `recoverai-demo` | Northwind Traders |

Each merchant sees only their own transactions — data isolation is enforced at the database level.

## Dashboard Pages

| Page | Path | Description |
|------|------|-------------|
| **Dashboard** | `/dashboard` | Overview: actionable transactions, risk distribution, recent activity |
| **Transactions** | `/dashboard/transactions` | Paginated, filterable transaction table |
| **Diagnosis** | `/dashboard/dashboard/diagnosis/[id]` | Six-stage pipeline walkthrough with evidence |
| **Recovery** | `/dashboard/recovery` | Recovery actions, approvals, live execution status |
| **Audit Log** | `/dashboard/audit-log` | Tamper-evident event log with hash chain verification |
| **Demo** | `/dashboard/demo` | Narrated walkthrough of the five decision cases |

## Key Features

### Transaction Diagnosis

Click any transaction → **Diagnosis** to see the complete pipeline:

```
Detection       → actionable (retryable, under cap)
Prioritization  → risk: 45, recoverability: 85
Diagnosis       → card_expired, recoverable: true
  Evidence: ["processor_response_code=card_expired", "retry_count=0"]
Strategy        → switch_payment_method
  Candidates: [switch_payment_method, retry, manual_followup]
  Policy: allowed (no retry cap, retryable)
Recovery        → simulated: success
  Seed: 42, provider: simulator
Verification    → passed
  Checks: [provider_confirmed=false, simulated=true, consistent=true]
```

### Audit Log

Every decision is recorded in an append-only, hash-chained audit log:

```text
Event: pipeline.stage.completed
Transaction: txn_00002
Stage: diagnosis
Hash: a3f2... (SHA-256)
Prev Hash: 7b91...
Timestamp: 2024-01-15T10:30:00.123Z
```

Run verification:
```bash
npx recoverai audit verify
```

### Demo Page

The `/dashboard/demo` page narrates the five decision cases with visual pipeline flow, showing exactly why each decision was made.

## Development Workflow

### Hot Reloading

```bash
# Dashboard only (faster)
cd apps/web && pnpm dev
```

### Database Browser

```bash
pnpm db:studio
```
Opens Prisma Studio at http://localhost:5555 to browse the SQLite database.

### Run Tests

```bash
pnpm test              # Unit + integration
pnpm test:e2e          # End-to-end (builds CLI first)
pnpm evaluate:pipeline # Pipeline evaluation against ground truth
```

## Production Deployment

### Vercel (Recommended)

1. Push to GitHub
2. Import in Vercel
3. Set environment variables:
   - `AUTH_SECRET` (required)
   - `AUTH_TRUST_HOST=true`
   - `DATABASE_URL` (PostgreSQL recommended for production)
   - `AI_API_KEY`, `AI_MODEL` (optional, for LLM stages)
4. Deploy

### Docker

```dockerfile
# Build
docker build -t recoverai-dashboard ./apps/web

# Run
docker run -p 3000:3000 \
  -e AUTH_SECRET=... \
  -e DATABASE_URL=... \
  recoverai-dashboard
```

## Configuration

| Variable | Required | Description |
|----------|----------|-------------|
| `AUTH_SECRET` | Yes | 32+ byte secret for Auth.js |
| `AUTH_TRUST_HOST` | Production | Trust host header in production |
| `DATABASE_URL` | Production | PostgreSQL connection string |
| `AI_API_KEY` | No | Anthropic API key for LLM stages |
| `AI_MODEL` | No | Model name (e.g., `claude-3-5-sonnet-20241022`) |
| `DEMO_USER_PASSWORD` | No | Override demo password in production |

## Security Notes

- **Nonce-based CSP**: Every page renders with a unique Content Security Policy nonce
- **Data isolation**: Merchants only see their own data (enforced by `merchant_id` on all queries)
- **No stored secrets**: Customer emails passed to providers for single calls, never stored
- **Audit trail**: All actions logged with hash chain for tamper detection

## Troubleshooting

### "Invalid credentials" on demo login
- Ensure `pnpm db:migrate:deploy` ran successfully
- Check `packages/database/prisma/dev.db` exists
- Demo users are seeded during migration

### Build fails with TypeScript errors
```bash
pnpm clean && pnpm build
```

### Database locked / migration fails
```bash
rm packages/database/prisma/dev.db
pnpm db:migrate:deploy
```

### Port 3000 in use
```bash
PORT=3001 pnpm dev:web
```