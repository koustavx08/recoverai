---
title: Getting Started
description: Set up RecoverAI and run your first analysis
---

# Getting Started

This guide walks you through setting up RecoverAI and running your first payment recovery analysis.

## Prerequisites

- **Node.js 22.13+** (required)
- **pnpm** (for full project development)
- No database server, API key, or payment account needed to start

## Option 1: CLI Only (Fastest)

The CLI works immediately with `npx` — no installation required.

```bash
# Initialize the database
npx recoverai init

# Run analysis on the bundled sample dataset
npx recoverai analyze
```

You'll see a risk analysis table with failure classifications, risk scores, and recovery candidates.

### Install Globally (Optional)

```bash
npm install -g recoverai
# or
pnpm add -g recoverai

recoverai analyze
```

## Option 2: Full Project (Dashboard + CLI)

For the merchant dashboard and contributing to the codebase:

```bash
# 1. Clone the repository
git clone https://github.com/koustavx08/recoverai.git
cd recoverai

# 2. Install dependencies
pnpm install

# 3. Set up the dashboard database (SQLite via Prisma)
echo 'DATABASE_URL="file:./dev.db"' > packages/database/.env
pnpm db:generate && pnpm db:migrate:deploy

# 4. Build all packages
pnpm build

# 5. Run the dashboard
echo "AUTH_SECRET=$(openssl rand -base64 33)" > apps/web/.env.local
pnpm dev:web
```

The dashboard will be available at **http://localhost:3000**.

### Demo Credentials

| Email | Password | Merchant |
|-------|----------|----------|
| `aurora@recoverai.dev` | `recoverai-demo` | Aurora Merchants |
| `northwind@recoverai.dev` | `recoverai-demo` | Northwind Traders |

Each login sees only its own merchant's data.

## Verify Your Setup

### CLI Verification

```bash
# Should show the database path
npx recoverai init

# Should show a risk analysis table
npx recoverai analyze
```

Expected output includes:
- Transaction IDs
- Failure classifications (e.g., `insufficient_funds`, `card_expired`)
- Risk scores (0-100)
- Recoverability scores (0-100)
- Recommended recovery actions

### Dashboard Verification

1. Open http://localhost:3000
2. Sign in with demo credentials
3. You should see:
   - Dashboard with transaction overview
   - Diagnosis pages with pipeline stage details
   - Audit log with hash-chained events
   - Demo page narrating the five decision cases

## Next Steps

| Goal | Guide |
|------|-------|
| Run the full pipeline on a transaction | [Quick Start CLI](/guide/quick-start-cli) |
| Understand the six-stage pipeline | [The Pipeline](/guide/pipeline) |
| Set up live recovery with Razorpay/SMTP | [Live Recovery Setup](/guides/live-recovery-setup) |
| Use your own payment data | [Analyzing Your Payments](/guides/analyzing-payments) |
| Run evaluations against ground truth | [Running Evaluations](/guides/evaluations) |

## Common Issues

### `command not found: pnpm`
```bash
npm install -g pnpm
# or
corepack enable && corepack prepare pnpm@latest --activate
```

### Database migration errors
```bash
# Reset and retry
rm packages/database/prisma/dev.db
pnpm db:migrate:deploy
```

### Port 3000 already in use
```bash
# Use a different port
PORT=3001 pnpm dev:web
```

### TypeScript errors during build
```bash
# Ensure you're on Node 22.13+
node --version

# Clean and rebuild
pnpm clean && pnpm build
```