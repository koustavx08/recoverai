---
title: recoverai user
description: Manage dashboard user accounts
---

# recoverai user

Manages user accounts for the RecoverAI merchant dashboard.

## Usage

```bash
recoverai user <subcommand> [options]
```

## Subcommands

| Command | Description |
|---------|-------------|
| `add` | Create a new dashboard user |
| `reset-password` | Reset password for existing user |

## user add

Creates a new user with a generated password.

```bash
recoverai user add --email <email> --merchant <merchant_id> [options]
```

### Options

| Option | Description |
|--------|-------------|
| `--email <email>` | User email (required) |
| `--merchant <id>` | Merchant ID (required) |
| `--name <name>` | Display name (optional) |
| `--json` | Output JSON |

### Example

```bash
recoverai user add --email john@merchant.com --merchant merchant_001 --name "John Smith"

# Output:
# ✓ User created
# Email: john@merchant.com
# Merchant: merchant_001
# Password: k7X9mP2q (shown once — save it!)
```

### JSON Output

```json
{
  "id": "user_abc123",
  "email": "john@merchant.com",
  "merchantId": "merchant_001",
  "name": "John Smith",
  "password": "k7X9mP2q",
  "createdAt": "2024-01-15T10:30:00Z"
}
```

## user reset-password

Generates a new password for an existing user.

```bash
recoverai user reset-password --email <email> [options]
```

### Options

| Option | Description |
|--------|-------------|
| `--email <email>` | User email (required) |
| `--json` | Output JSON |

### Example

```bash
recoverai user reset-password --email john@merchant.com

# Output:
# ✓ Password reset
# Email: john@merchant.com
# New password: m4N8pQ5w (shown once — save it!)
```

## Demo Users

In development/repo mode, these users are seeded:

| Email | Password | Merchant |
|-------|----------|----------|
| `aurora@recoverai.dev` | `recoverai-demo` | Aurora Merchants |
| `northwind@recoverai.dev` | `recoverai-demo` | Northwind Traders |

Set `DEMO_USER_PASSWORD` env var to customize in production.

## Authentication

- **Auth.js** (NextAuth) with credentials provider
- **Passwords** — Bcrypt hashed (never stored in plaintext)
- **Sessions** — JWT-based, 30-day expiry
- **Data isolation** — Users only see their merchant's data

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `1` | User already exists (add) / not found (reset) |
| `2` | Missing required options |
| `4` | Database error |

## Notes

- Password shown **once** — save immediately
- No password recovery via email (operator-managed)
- Use `recoverai user reset-password` for lost passwords
- In production, set `DEMO_USER_PASSWORD` to enable demo logins