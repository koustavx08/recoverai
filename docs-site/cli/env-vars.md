---
title: Environment Variables
description: Complete reference for all RecoverAI environment variables
---

# Environment Variables

Complete reference for all configuration options via environment variables.

## Quick Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | No | `file:~/.recoverai/recoverai.db` | SQLite database path |
| `AI_API_KEY` | No | — | Anthropic API key |
| `AI_MODEL` | No | `claude-3-5-sonnet-20241022` | LLM model name |
| `RAZORPAY_KEY_ID` | Live only | — | Razorpay Key ID |
| `RAZORPAY_KEY_SECRET` | Live only | — | Razorpay Key Secret |
| `SMTP_HOST` | Live only | — | SMTP server host |
| `SMTP_PORT` | Live only | — | SMTP port |
| `SMTP_USER` | Live only | — | SMTP username |
| `SMTP_PASSWORD` | Live only | — | SMTP password |
| `SMTP_FROM` | Live only | — | From email address |
| `DEBUG` | No | `false` | Enable debug logging |
| `DEMO_USER_PASSWORD` | No | — | Demo user password override |

## Database

### `DATABASE_URL`

```bash
# Default (per-user)
DATABASE_URL="file:~/.recoverai/recoverai.db"

# Custom path
DATABASE_URL="file:/data/recoverai.db"

# Relative path (repo development)
DATABASE_URL="file:./dev.db"

# In-memory (testing only)
DATABASE_URL="file::memory:?cache=shared"
```

**Format:** `file:<path>` — SQLite file URI

## AI / LLM

### `AI_API_KEY`

Anthropic API key for Claude. Enables LLM-powered Diagnosis and Strategy stages.

```bash
AI_API_KEY=sk-ant-api03-...
```

**Without this:** Rule-based fallback used for Diagnosis and Strategy. All other stages remain deterministic.

### `AI_MODEL`

```bash
AI_MODEL=claude-3-5-sonnet-20241022
# Or: claude-3-opus-20240229, claude-3-haiku-20240307
```

**Default:** `claude-3-5-sonnet-20241022`

## Live Recovery: Razorpay

### `RAZORPAY_KEY_ID`

```bash
RAZORPAY_KEY_ID=rzp_live_abc123xyz
```

From Razorpay Dashboard → Settings → API Keys → Live Mode.

### `RAZORPAY_KEY_SECRET`

```bash
RAZORPAY_KEY_SECRET=secret_xyz789
```

**Never commit these.** Use secret managers in production.

## Live Recovery: SMTP

### `SMTP_HOST`

```bash
SMTP_HOST=smtp.sendgrid.net
```

### `SMTP_PORT`

```bash
SMTP_PORT=587
```

Common ports: 587 (STARTTLS), 465 (SSL), 25 (plain).

### `SMTP_USER`

```bash
SMTP_USER=apikey
```

Often "apikey" for SendGrid, Mailgun, etc.

### `SMTP_PASSWORD`

```bash
SMTP_PASSWORD=SG.xxxxxxxxxxxx
```

API key or SMTP password.

### `SMTP_FROM`

```bash
SMTP_FROM=recovery@merchant.com
```

Must be verified sender domain in your SMTP provider.

## Debugging

### `DEBUG`

```bash
DEBUG=1
# Or
DEBUG=true
```

Enables:
- Pipeline stage logging
- Full stack traces on errors
- SQL query logging
- HTTP request/response logging (providers)

## Demo Users

### `DEMO_USER_PASSWORD`

```bash
DEMO_USER_PASSWORD=custom-demo-password
```

Overrides the default demo password (`recoverai-demo`) for seeded demo users in production.

**Required** to enable demo logins in production deployments.

## Configuration Files

### `.env` File

```bash
# .env (project root or packages/cli)
DATABASE_URL="file:./dev.db"
AI_API_KEY="sk-ant-..."
RAZORPAY_KEY_ID="rzp_live_..."
RAZORPAY_KEY_SECRET="..."
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT="587"
SMTP_USER="apikey"
SMTP_PASSWORD="SG...."
SMTP_FROM="recovery@merchant.com"
DEBUG=1
```

### `.env.local` (Dashboard)

```bash
# apps/web/.env.local
AUTH_SECRET="generated-secret"
AUTH_TRUST_HOST=true
DATABASE_URL="file:../database/prisma/dev.db"
AI_API_KEY="sk-ant-..."
```

## Validation

All variables validated at startup via Zod schema (`packages/config/src/load.ts`):

```typescript
// Fails fast with all errors listed
ConfigSchema.parse(process.env)
```

### Validation Errors

```bash
$ recoverai analyze
Error: Configuration validation failed:
  - DATABASE_URL: Must start with "file:"
  - RAZORPAY_KEY_ID: Required when RAZORPAY_KEY_SECRET is set
  - SMTP_PORT: Must be a valid port number (1-65535)
```

## Precedence

1. **Command-line flags** (highest)
2. **Environment variables**
3. **`.env` file**
4. **Defaults** (lowest)

## Security Best Practices

| Practice | Description |
|----------|-------------|
| **Never commit `.env`** | Add to `.gitignore` |
| **Use secret managers** | Vercel, AWS Secrets Manager, Doppler, etc. |
| **Rotate keys quarterly** | Razorpay, SMTP, Anthropic |
| **Separate environments** | Different credentials per env |
| **Least privilege** | API keys with minimal required scopes |
| **Monitor usage** | Alert on unusual API volume |

## Example: Production

```bash
# Production server environment
DATABASE_URL="file:/var/lib/recoverai/prod.db"
AI_API_KEY="sk-ant-prod-..."
AI_MODEL="claude-3-5-sonnet-20241022"
RAZORPAY_KEY_ID="rzp_live_prod_..."
RAZORPAY_KEY_SECRET="prod-secret-..."
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT="587"
SMTP_USER="apikey"
SMTP_PASSWORD="SG.prod-..."
SMTP_FROM="recovery@merchant.com"
```

## Example: Development

```bash
# Local development
DATABASE_URL="file:./dev.db"
DEBUG=1
# No AI keys — uses fallback
# No live credentials — simulation only
```