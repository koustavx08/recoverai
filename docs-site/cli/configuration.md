---
title: CLI Configuration
description: Environment variables and configuration options
---

# CLI Configuration

RecoverAI is configured via environment variables. Create a `.env` file or export in your shell.

## Configuration File

```bash
# Copy example
cp .env.example .env

# Edit
nano .env
```

## Environment Variables

### Database

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `file:~/.recoverai/recoverai.db` | SQLite database path. Use `file:/absolute/path.db` for custom location. |

```bash
# Custom location
DATABASE_URL="file:/data/recoverai.db"

# In-memory (testing only)
DATABASE_URL="file::memory:"
```

### AI / LLM (Optional)

| Variable | Description |
|----------|-------------|
| `AI_API_KEY` | Anthropic API key for Claude |
| `AI_MODEL` | Model name (default: `claude-3-5-sonnet-20241022`) |

```bash
AI_API_KEY=sk-ant-...
AI_MODEL=claude-3-5-sonnet-20241022
```

**Without these:** Rule-based fallback is used for Diagnosis and Strategy stages. All other stages are always deterministic.

### Live Recovery: Razorpay

| Variable | Required | Description |
|----------|----------|-------------|
| `RAZORPAY_KEY_ID` | Yes | Razorpay Key ID (from Dashboard → Settings → API Keys) |
| `RAZORPAY_KEY_SECRET` | Yes | Razorpay Key Secret |

```bash
RAZORPAY_KEY_ID=rzp_live_abc123
RAZORPAY_KEY_SECRET=xyz789
```

### Live Recovery: SMTP (Email)

| Variable | Required | Description |
|----------|----------|-------------|
| `SMTP_HOST` | Yes | SMTP server hostname |
| `SMTP_PORT` | Yes | SMTP port (usually 587) |
| `SMTP_USER` | Yes | SMTP username |
| `SMTP_PASSWORD` | Yes | SMTP password |
| `SMTP_FROM` | Yes | From email address |

```bash
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=SG.xxx...
SMTP_FROM=recovery@merchant.com
```

### Debugging

| Variable | Description |
|----------|-------------|
| `DEBUG=1` | Enable verbose logging: pipeline steps, full stack traces, SQL queries |

```bash
DEBUG=1 recoverai pipeline run --transaction txn_00002
```

## Validation

Configuration is validated at startup. Invalid or missing production settings fail loudly:

```bash
$ recoverai recover --transaction txn_00007 --live
Error: Configuration validation failed:
  - RAZORPAY_KEY_ID: Required for live payment_link execution
  - RAZORPAY_KEY_SECRET: Required for live payment_link execution
```

## Per-Command Config

Some commands accept config via flags:

```bash
# Override database for one command
recoverai analyze --database file:/tmp/test.db

# Override seed
recoverai pipeline run --seed 12345

# JSON output
recoverai analyze --json
```

## Configuration Precedence

1. **Command-line flags** (highest)
2. **Environment variables**
3. **`.env` file**
4. **Defaults** (lowest)

## Example: Complete Production Config

```bash
# .env.production
DATABASE_URL="file:/var/lib/recoverai/prod.db"
AI_API_KEY="sk-ant-..."
AI_MODEL="claude-3-5-sonnet-20241022"
RAZORPAY_KEY_ID="rzp_live_..."
RAZORPAY_KEY_SECRET="..."
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT="587"
SMTP_USER="apikey"
SMTP_PASSWORD="SG...."
SMTP_FROM="recovery@merchant.com"
```

## Example: Development Config

```bash
# .env.development
DATABASE_URL="file:./dev.db"
DEBUG=1
# No AI keys — uses rule-based fallback
# No live credentials — simulation only
```

## Security Notes

- **Never commit `.env` files** — Add to `.gitignore`
- **Use secret managers** in production (Vercel, Docker secrets, AWS Secrets Manager, etc.)
- **Rotate keys regularly** — Especially Razorpay and SMTP credentials
- **Separate environments** — Different credentials for dev/staging/prod
- **Customer emails** — Passed to provider for single call, never stored

## Validation Schema

All config validated via Zod schema in `packages/config/src/load.ts`:

```typescript
const ConfigSchema = z.object({
  databaseUrl: z.string().startsWith('file:'),
  ai: z.object({
    apiKey: z.string().optional(),
    model: z.string().default('claude-3-5-sonnet-20241022'),
  }).optional(),
  razorpay: z.object({
    keyId: z.string().optional(),
    keySecret: z.string().optional(),
  }).optional(),
  smtp: z.object({
    host: z.string().optional(),
    port: z.number().optional(),
    user: z.string().optional(),
    password: z.string().optional(),
    from: z.string().email().optional(),
  }).optional(),
  debug: z.boolean().default(false),
})
```