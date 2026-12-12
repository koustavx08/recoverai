---
title: recoverai init
description: Initialize the RecoverAI database
---

# recoverai init

Creates the SQLite database and prints its location. Run once before other commands.

## Usage

```bash
recoverai init [options]
```

## Options

| Option | Description |
|--------|-------------|
| `--force` | Overwrite existing database |
| `--json` | Output JSON |

## Examples

```bash
# First time setup
recoverai init

# Output:
# ✓ Database created at /home/user/.recoverai/recoverai.db

# Force recreate
recoverai init --force

# JSON output
recoverai init --json
# {"databasePath": "/home/user/.recoverai/recoverai.db", "created": true}
```

## Database Location

| Environment | Path |
|-------------|------|
| Default | `~/.recoverai/recoverai.db` |
| `DATABASE_URL=file:/custom/path.db` | `/custom/path.db` |
| npm package install | `~/.recoverai/recoverai.db` |
| Repo development | `packages/database/prisma/dev.db` |

## What It Creates

- SQLite database file
- Tables: `transactions`, `executions`, `audit_events`, `users`, `merchants`
- Indexes for query performance
- Demo data (in repo development mode)

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `1` | Database already exists (use `--force`) |
| `4` | Database error (permissions, disk full, etc.) |

## Notes

- Safe to run multiple times (no-op if database exists)
- Use `--force` to reset (deletes all data)
- In repo, `pnpm db:migrate:deploy` handles schema for dashboard