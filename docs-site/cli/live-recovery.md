---
title: Live Recovery Setup
description: Enable real payment recovery with Razorpay and SMTP
---

# Live Recovery Setup

Guide to configuring and running live payment recovery with real providers.

## Overview

| Provider | Action | Use Case |
|----------|--------|----------|
| **Razorpay** | `payment_link` | Send payment link to customer |
| **SMTP** | `manual_followup` | Send recovery email |

**Simulation is always default.** Live execution requires explicit `--live` flag.

## Prerequisites

### Razorpay Account

1. Create account at [razorpay.com](https://razorpay.com)
2. Complete KYC verification
3. Go to **Settings → API Keys**
4. Generate **Live Mode** keys:
   - `RAZORPAY_KEY_ID` (e.g., `rzp_live_abc123`)
   - `RAZORPAY_KEY_SECRET`

### SMTP Provider

Any SMTP provider works (SendGrid, Mailgun, AWS SES, Postmark, etc.):

| Provider | Host | Port |
|----------|------|------|
| SendGrid | smtp.sendgrid.net | 587 |
| Mailgun | smtp.mailgun.org | 587 |
| AWS SES | email-smtp.us-east-1.amazonaws.com | 587 |
| Postmark | smtp.postmarkapp.com | 587 |

## Configuration

```bash
# .env or shell export

# Razorpay (for payment_link)
RAZORPAY_KEY_ID=rzp_live_abc123
RAZORPAY_KEY_SECRET=xyz789

# SMTP (for manual_followup email)
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=SG.xxx...
SMTP_FROM=recovery@merchant.com
```

## Live Recovery Flow

```bash
# 1. Request live recovery (creates pending execution)
recoverai recover --transaction txn_00007 --live --email customer@example.com

# Output:
# Execution created: exec_live_xyz789
# Status: pending_approval (if strategy requires approval)
# OR
# Status: executing (if no approval needed)

# 2. If approval required:
recoverai approve exec_live_xyz789 --approver ops@merchant.com

# 3. Later: check if customer paid
recoverai check exec_live_xyz789
```

## Approval Gates

By default, these require approval:

| Strategy | Threshold |
|----------|-----------|
| `manual_followup` | Amount > $1,000 |
| `payment_link` | Amount > $5,000 |
| `manual_review` | Always |

Configure in `packages/config/src/policy.ts`.

## Safety Guarantees

| Guarantee | Description |
|-----------|-------------|
| **No fallback** | `--live` fails if credentials missing — never simulates |
| **Retry blocked** | Live `retry` always blocked (needs saved token) |
| **Approval logged** | Every approval in audit trail with approver email |
| **Email not stored** | Customer email passed to provider for single call only |
| **Provider confirmation required** | Revenue only counted after `check` confirms payment |

## Testing Live Setup

```bash
# 1. Verify credentials
recoverai recover --transaction txn_00002 --live --email test@example.com --dry-run
# (Add --dry-run flag if available, or use a test transaction)

# 2. Check Razorpay connectivity
curl -u "$RAZORPAY_KEY_ID:$RAZORPAY_KEY_SECRET" \
  https://api.razorpay.com/v1/payment_links

# 3. Check SMTP connectivity
# (Use provider's test tools)
```

## Production Checklist

- [ ] Razorpay live keys configured (not test keys)
- [ ] SMTP credentials tested
- [ ] Approval thresholds appropriate for business
- [ ] Monitoring: `recoverai check` cron job for pending executions
- [ ] Audit log verification scheduled daily
- [ ] Head hash stored externally
- [ ] Separate credentials for staging/production
- [ ] Rollback plan for provider issues

## Monitoring

```bash
# Check all pending executions (cron every 15 min)
for exec in $(recoverai audit log --type recovery.executed --status pending --json | jq -r '.[].id'); do
  recoverai check "$exec"
done

# Daily audit verification
recoverai audit verify --json | jq -r '.valid'  # Alert if false
```

## Troubleshooting

### Razorpay Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `BAD_REQUEST_ERROR` | Invalid amount/currency | Check transaction data |
| `AUTHENTICATION_FAILED` | Wrong credentials | Verify KEY_ID/SECRET |
| `RATE_LIMIT_EXCEEDED` | Too many requests | Add delay between calls |

### SMTP Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `EAUTH` | Wrong credentials | Verify USER/PASSWORD |
| `ECONNECTION` | Host/port wrong | Check SMTP_HOST/PORT |
| `ETIMEDOUT` | Network/firewall | Check outbound 587 |

### No Revenue Counted

```bash
# Must run check to confirm payment
recoverai check exec_live_abc123

# Report only shows confirmed revenue
recoverai report
# Live Confirmed Revenue: $149.99 (only after check)
```

## Security

- **Rotate keys quarterly** — Razorpay and SMTP
- **Use dedicated API users** — Not admin accounts
- **Restrict IP** — If provider supports IP allowlisting
- **Monitor usage** — Set up alerts for unusual volume
- **Separate environments** — Dev/staging/prod credentials