# recoverai

**AI-assisted revenue recovery for failed and abandoned payments.** The
RecoverAI CLI takes payment data, works out which failures are worth chasing
and why they failed, picks a bounded recovery action, executes it (simulated
by default, real on request), and verifies the result — with every decision
explained and every step written to a tamper-evident audit log.

Requires **Node.js 22.13+**. No database server, API key or payment account
needed to start: data lives in a local SQLite file and recovery is simulated
until you ask for real execution.

```bash
npx recoverai init        # creates ~/.recoverai/recoverai.db
npx recoverai analyze     # risk analysis of the bundled sample dataset
```

Or install it: `npm install -g recoverai`.

## Try it

Every command runs against a bundled sample dataset unless you pass
`--file` (JSON or CSV).

```bash
recoverai analyze                                  # classify failures, score risk, rank candidates
recoverai pipeline run --transaction txn_00002     # the full six-stage pipeline for one payment
recoverai pipeline run                             # every payment in the dataset
recoverai report                                   # portfolio report
recoverai ingest --file ./my-payments.csv          # load your own data
recoverai analyze --file ./my-payments.csv --json
```

## How it decides

| Stage | Decides | How |
| --- | --- | --- |
| Detection | Is this revenue at risk, worth pursuing now? | Rules: status, retryability, retry cap |
| Prioritization | How much is at stake, how urgently? | Rules: risk and recoverability scores |
| Diagnosis | Why did it fail, is it recoverable? | Claude (if configured), grounded in cited evidence; rule-based fallback |
| Strategy | What should we try? | Claude picks only from a policy-narrowed set; rule-based fallback |
| Recovery | Should it run, and with what result? | Policy gate, then a seeded simulation or a real provider call |
| Verification | Is the result consistent? | Independent rule checks |

The model never picks an action, sets an amount or decides whether human
approval is needed.

## Live recovery

Simulation is the default. Real execution is per transaction and opt-in:

```bash
export RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=...
recoverai recover --transaction txn_00007 --live --email customer@example.com
recoverai approve <executionId> --approver you@example.com   # for approval-gated strategies
recoverai check <executionId>                                # has the customer paid?
```

- Payment links go through Razorpay; email follow-ups through SMTP
  (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`).
- A live automatic retry is always blocked — it would need a saved payment
  token, which RecoverAI never stores.
- Nothing counts as recovered until the provider confirms payment
  (`recoverai check`).
- The customer's email goes to the provider for that one call and is never
  stored.

## Commands

| Command | |
| --- | --- |
| `init` | Create the database and report where it is |
| `ingest`, `analyze` | Load data; deterministic risk analysis |
| `agent --stage <stage> --transaction <id>` | Run one pipeline stage |
| `pipeline run` | Full pipeline, one transaction or a whole file (always simulated) |
| `recover` / `approve` / `check` | Recovery for one transaction; human approval; payment confirmation |
| `report` | Simulated portfolio metrics plus provider-confirmed live recoveries |
| `simulate` | Exercise the payment simulator |
| `user add` / `user reset-password` | Logins for the RecoverAI dashboard |
| `audit verify` | Recompute the audit log's hash chain |

Run `recoverai <command> --help` for options.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL=file:/path/to.db` | Use a different SQLite file (default `~/.recoverai/recoverai.db`) |
| `AI_API_KEY`, `AI_MODEL` | Use Claude for diagnosis and strategy |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Live payment links |
| `SMTP_*` | Live recovery emails |
| `DEBUG=1` | Full stack traces |

## More

Source, the merchant dashboard, architecture and the security model:
[github.com/koustavx08/recoverai](https://github.com/koustavx08/recoverai).

The live providers haven't been run against real accounts yet — start with
a small, watched run.

MIT licensed.
