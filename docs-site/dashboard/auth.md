---
title: Dashboard Authentication
description: Auth.js configuration and user management
---

# Dashboard Authentication

The dashboard uses **Auth.js (NextAuth) v5** with credentials provider for authentication.

## Configuration

### Auth Secret

```bash
# Generate
openssl rand -base64 33

# Set in apps/web/.env.local
AUTH_SECRET=your-generated-secret
```

### Required for Production

```bash
# apps/web/.env.local
AUTH_SECRET=...
AUTH_TRUST_HOST=true  # Required for `next start` (production)
```

## Credentials Provider

Users authenticate with email/password:

```typescript
// apps/web/lib/auth.ts
CredentialsProvider({
  name: 'Credentials',
  credentials: {
    email: { label: 'Email', type: 'email' },
    password: { label: 'Password', type: 'password' },
  },
  async authorize(credentials) {
    // Validates against database
    // Returns user object or null
  }
})
```

## User Model

```prisma
// packages/database/prisma/schema.prisma
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  passwordHash  String
  name          String?
  merchantId    String
  merchant      Merchant  @relation(fields: [merchantId], references: [id])
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
}
```

## Merchant Isolation

**Critical:** Each user belongs to one merchant and sees only that merchant's data.

```typescript
// Enforced in all queries
const transactions = await prisma.transaction.findMany({
  where: { merchantId: session.user.merchantId }
})
```

## Session

- **Strategy:** JWT (stateless)
- **Expiry:** 30 days
- **Refresh:** Automatic on activity
- **Cookie:** HttpOnly, Secure, SameSite=Lax

```typescript
// apps/web/lib/auth.ts
session: {
  strategy: 'jwt',
  maxAge: 30 * 24 * 60 * 60, // 30 days
}
```

## Demo Users

Seeded during `pnpm db:migrate:deploy`:

| Email | Password | Merchant |
|-------|----------|----------|
| `aurora@recoverai.dev` | `recoverai-demo` | Aurora Merchants |
| `northwind@recoverai.dev` | `recoverai-demo` | Northwind Traders |

### Production Demo Access

Set `DEMO_USER_PASSWORD` to enable in production:

```bash
# .env.local
DEMO_USER_PASSWORD=secure-demo-password
```

## Password Management

### Creating Users (CLI)

```bash
recoverai user add --email john@merchant.com --merchant merchant_001 --name "John Smith"
# Password shown once — save it!
```

### Resetting Passwords (CLI)

```bash
recoverai user reset-password --email john@merchant.com
# New password shown once
```

### Password Hashing

- **Algorithm:** bcryptjs (cost factor 12)
- **Never stored in plaintext**
- **No email-based reset** — Operator-managed only

## Middleware Protection

```typescript
// apps/web/middleware.ts
export { auth as middleware } from '@/lib/auth'

export const config = {
  matcher: ['/dashboard/:path*'],
}
```

All `/dashboard/*` routes require authentication.

## Customization

### Adding OAuth Providers

```typescript
// apps/web/lib/auth.ts
import GitHubProvider from 'next-auth/providers/github'

providers: [
  CredentialsProvider({...}),
  GitHubProvider({
    clientId: process.env.GITHUB_ID,
    clientSecret: process.env.GITHUB_SECRET,
  }),
]
```

### Custom Pages

```typescript
// apps/web/lib/auth.ts
pages: {
  signIn: '/login',
  error: '/login', // Error code passed in query
}
```

## Security Headers

```typescript
// apps/web/next.config.ts
async headers() {
  return [{
    source: '/:path*',
    headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ],
  }]
}
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `AUTH_SECRET` not set | Generate with `openssl rand -base64 33` |
| "Invalid credentials" | Check demo users seeded: `pnpm db:migrate:deploy` |
| Session not persisting | Verify `AUTH_TRUST_HOST=true` in production |
| CSRF errors | Ensure `AUTH_SECRET` matches across deployments |
| Redirect loops | Check `pages.signIn` and middleware matcher |