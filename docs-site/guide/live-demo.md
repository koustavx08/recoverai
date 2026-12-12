---
title: Live Demo
description: Try RecoverAI instantly in the browser
---

# Live Demo

Experience RecoverAI without installing anything.

## 🌐 Try It Now

**[recoverai-demo.vercel.app](https://recoverai-demo.vercel.app)**

### Demo Credentials

| Field | Value |
|-------|-------|
| **Email** | `aurora@recoverai.dev` |
| **Password** | `recoverai-demo` |

## What You'll See

### 1. Dashboard Overview
- Actionable transaction count
- Risk score distribution
- Recent recovery activity
- Quick navigation to all sections

### 2. Transaction List
- Paginated, sortable table
- Filter by status, risk, date
- Click any row for diagnosis

### 3. Pipeline Diagnosis
Six-stage walkthrough for each transaction:
```
Detection → Prioritization → Diagnosis → Strategy → Recovery → Verification
```
- Evidence citations at each stage
- Policy decisions explained
- Simulated vs live execution paths

### 4. Recovery Actions
- Pending approvals queue
- Live execution status
- Provider confirmation tracking

### 5. Audit Log
- Hash-chained event log
- Tamper verification button
- Full event detail view

### 6. Interactive Demo Page
Narrated walkthrough of the five core decision cases:
1. **Switch payment method** — Customer has alternative payment history
2. **Already succeeded** — Detection prevents duplicate work
3. **Retry cap hit** — Blocked before wasting gateway calls
4. **Manual review** — Ambiguous errors escalated to humans
5. **Approval required** — High-value follow-up needs sign-off

## Demo Limitations

| Aspect | Demo Behavior |
|--------|---------------|
| **Data** | Bundled sample dataset only |
| **Recovery** | Simulated only (no real Razorpay/SMTP) |
| **AI** | Rule-based fallback (no API key configured) |
| **Database** | Resets on each Vercel cold start |
| **Persistence** | Changes lost on instance restart |

## Running the Demo Locally

Want the full experience with persistence?

```bash
git clone https://github.com/koustavx08/recoverai.git
cd recoverai
pnpm install
echo 'DATABASE_URL="file:./dev.db"' > packages/database/.env
pnpm db:generate && pnpm db:migrate:deploy
pnpm build
echo "AUTH_SECRET=$(openssl rand -base64 33)" > apps/web/.env.local
pnpm dev:web
```

Then open http://localhost:3000 with the same credentials.

## Screenshots

### Dashboard Overview
![Dashboard Overview](/screenshots/dashboard-overview.png)

### Pipeline Diagnosis
![Pipeline Diagnosis](/screenshots/pipeline-diagnosis.png)

### Demo Page
![Demo Page](/screenshots/demo-page.png)

## Share the Demo

```
https://recoverai-demo.vercel.app
```

Perfect for:
- Evaluating the product
- Stakeholder demos
- Understanding the decision framework
- Testing the UI/UX

## Next Steps

- [Quick Start CLI](/guide/quick-start-cli) — Run analysis from terminal
- [Getting Started](/guide/getting-started) — Full local setup
- [Live Recovery Setup](/guides/live-recovery-setup) — Enable real payments