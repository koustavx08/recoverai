---
title: Dashboard Development
description: Local development workflow for the dashboard
---

# Dashboard Development

Guide to developing and testing the RecoverAI dashboard locally.

## Prerequisites

- Node.js 22.13+
- pnpm
- Repository cloned and dependencies installed

## Quick Start

```bash
# From repo root
git clone https://github.com/koustavx08/recoverai.git
cd recoverai
pnpm install

# Database
echo 'DATABASE_URL="file:./dev.db"' > packages/database/.env
pnpm db:generate && pnpm db:migrate:deploy

# Build all packages
pnpm build

# Dashboard only (fast, with hot reload)
cd apps/web && pnpm dev
```

**Open http://localhost:3000**

## Development Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start Next.js dev server (port 3000) |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm typecheck` | TypeScript check |
| `pnpm lint` | ESLint |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | Playwright E2E tests |

## Project Structure

```
apps/web/
├── app/
│   ├── (dashboard)/          # Route group (authenticated)
│   │   ├── dashboard/        # Overview + diagnosis
│   │   ├── transactions/     # Transaction table
│   │   ├── recovery/         # Recovery management
│   │   ├── audit-log/        # Audit log
│   │   └── demo/             # Decision demo
│   ├── login/                # Login page
│   ├── api/                  # API routes (minimal)
│   ├── layout.tsx            # Root layout
│   ├── globals.css           # Global styles
│   └── not-found.tsx         # 404 page
├── components/
│   ├── layout/               # AppShell, Sidebar, PageHeader
│   ├── ui/                   # Button, Card, Table, Badge, etc.
│   ├── transit/              # Decision visualization
│   └── loading/              # Skeletons
├── lib/
│   ├── auth.ts               # Auth.js config
│   ├── db.ts                 # Prisma client singleton
│   ├── analysis.ts           # Risk analysis helpers
│   ├── audit.ts              # Audit log helpers
│   ├── diagnosis.ts          # Pipeline stage helpers
│   ├── humanize.ts           # Formatting utilities
│   └── transactions.ts       # Transaction queries
├── middleware.ts             # Auth protection
├── tailwind.config.ts        # Tailwind config
├── tsconfig.json             # TypeScript config
└── next.config.ts            # Next.js config
```

## Database

### Prisma Client

```typescript
// apps/web/lib/db.ts
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

export const db = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
```

### Migrations

```bash
# Generate migration from schema changes
pnpm db:generate

# Apply migrations
pnpm db:migrate:deploy

# Reset database (dev only)
rm packages/database/prisma/dev.db
pnpm db:migrate:deploy
```

### Prisma Studio

```bash
pnpm db:studio
# Opens http://localhost:5555
```

## Hot Reloading

### Next.js Fast Refresh

- **Components** — Auto-refresh on save
- **Lib files** — Full reload (no HMR for server code)
- **Config changes** — Require restart

### Dashboard-Only Dev

```bash
# From apps/web (faster, no monorepo overhead)
cd apps/web
pnpm dev
```

## Environment Variables

### `apps/web/.env.local`

```bash
# Required
AUTH_SECRET=your-secret-here

# Optional (for LLM features)
AI_API_KEY=sk-ant-...
AI_MODEL=claude-3-5-sonnet-20241022

# Database (auto-set by repo setup)
DATABASE_URL="file:../database/prisma/dev.db"
```

## TypeScript

### Strict Mode

```json
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true
  }
}
```

### Path Aliases

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./*"],
      "@/components/*": ["./components/*"],
      "@/lib/*": ["./lib/*"]
    }
  }
}
```

## Styling

### Tailwind CSS

```bash
# Config
apps/web/tailwind.config.ts

# Global styles
apps/web/app/globals.css
```

### Custom Theme

```typescript
// tailwind.config.ts
theme: {
  extend: {
    colors: {
      primary: {
        50: '#f0f9ff',
        500: '#0ea5e9',
        600: '#0284c7',
        700: '#0369a1',
      },
    },
  },
}
```

### CSS Variables

```css
/* globals.css */
:root {
  --color-primary: 14 165 233;
  --radius: 0.5rem;
}

.dark {
  --color-primary: 56 189 248;
}
```

## Testing

### Unit Tests

```bash
pnpm test
# Runs Vitest
```

### E2E Tests

```bash
pnpm test:e2e
# Runs Playwright against built app
```

### Test Structure

```
apps/web/
├── __tests__/              # Unit tests
│   ├── components/         # Component tests
│   └── lib/                # Utility tests
└── e2e/                    # Playwright tests
    ├── auth.spec.ts
    ├── dashboard.spec.ts
    └── diagnosis.spec.ts
```

## Adding Pages

### 1. Create Page

```tsx
// app/(dashboard)/new-page/page.tsx
import { PageHeader } from '@/components/layout/page-header'

export default function NewPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="New Page" description="Page description" />
      <div className="card">Content</div>
    </div>
  )
}
```

### 2. Add Navigation

```tsx
// components/layout/sidebar.tsx
const navigation = [
  { href: '/dashboard', label: 'Dashboard', icon: HomeIcon },
  { href: '/dashboard/new-page', label: 'New Page', icon: NewIcon },
  // ...
]
```

### 3. Add Components

```tsx
// components/new-page/new-component.tsx
'use client'

export function NewComponent() {
  return <div>...</div>
}
```

## Debugging

### React DevTools

Install browser extension for component inspection.

### VS Code Debugging

```json
// .vscode/launch.json
{
  "configurations": [
    {
      "name": "Next.js: Debug",
      "type": "node-terminal",
      "command": "pnpm dev",
      "cwd": "${workspaceFolder}/apps/web"
    }
  ]
}
```

### Console Logging

```typescript
// Server components: logs to terminal
console.log('Server:', data)

// Client components: logs to browser console
'use client'
console.log('Client:', data)
```

## Common Issues

| Issue | Solution |
|-------|----------|
| `Module not found` | `pnpm install` at repo root |
| Type errors | `pnpm typecheck` |
| Hydration mismatch | Check server/client component boundaries |
| Auth not working | Verify `AUTH_SECRET` in `.env.local` |
| Database locked | `rm dev.db && pnpm db:migrate:deploy` |
| Port in use | `PORT=3001 pnpm dev` |
| Stale Prisma client | `pnpm db:generate` |

## Performance Profiling

```bash
# Next.js build analysis
ANALYZE=true pnpm build

# Bundle analyzer
npx @next/bundle-analyzer
```

## Linting & Formatting

```bash
# Check
pnpm lint

# Fix
pnpm lint --fix

# Format
pnpm format
```