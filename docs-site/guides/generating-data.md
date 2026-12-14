---
title: Generating Test Data
description: Create large, reproducible synthetic transaction datasets
---

# Generating Test Data

The bundled sample data in `data/samples/` is a small, hand-written set. For load testing, demos, or trying the pipeline on a realistic mix of outcomes, generate a larger synthetic dataset.

This needs the repository checkout (see [Dashboard Development](/dashboard/development)); the generator isn't part of the npm package.

## Generate a dataset

```bash
pnpm generate:data -- --count 10000 --seed 42
```

| Option | Default | Description |
| --- | --- | --- |
| `--count <n>` | `100` | Number of transactions |
| `--seed <n>` | `42` | Random seed |

It writes two files with the same records:

- `data/generated/transactions.json`: full records, including every payment attempt
- `data/generated/transactions.csv`: one flat row per transaction

`data/generated/` is ignored by git. Running the command again overwrites both files.

## Reproducible output

The generator uses a seeded random number generator and a fixed date anchor, so the same `--count` and `--seed` always produce byte-for-byte identical files. Change the seed to get a different dataset of the same size.

## What the data looks like

- Two merchants: `mer_aurora_retail` and `mer_northwind_saas`
- Repeat customers: about 40% of transactions go to the most frequent fifth of customers, and each customer has a fixed reliability trait that affects how often their payments fail
- Amounts: 88% between ₹150 and ₹3,000, and 12% between ₹8,000 and ₹60,000, so high-value risk scoring gets exercised
- Weighted, non-uniform distributions of outcomes and payment methods. In a 200-transaction run with seed 42: 141 succeeded, 38 failed, 12 abandoned, 6 refunded, 3 pending
- Failure codes from the same taxonomy the classifier understands (see [Risk Scoring](/architecture/risk-scoring))

A JSON record:

```json
{
  "id": "gen_txn_000002",
  "merchantId": "mer_aurora_retail",
  "customerId": "gen_cus_00002",
  "amount": { "amount": 271300, "currency": "INR" },
  "status": "succeeded",
  "paymentMethod": "card",
  "attempts": [
    {
      "id": "gen_txn_000002_atm_1",
      "transactionId": "gen_txn_000002",
      "status": "succeeded",
      "paymentMethod": "card",
      "attemptedAt": "2025-12-28T12:13:09.607Z"
    }
  ],
  "createdAt": "2025-12-28T12:12:39.607Z",
  "updatedAt": "2025-12-28T12:13:09.607Z",
  "metadata": { "scenario": "succeeded", "generated": true }
}
```

The same records as CSV:

```text
id,merchantId,customerId,amount,currency,status,paymentMethod,failureReasonCode,attemptCount,lastAttemptAt,createdAt
gen_txn_000001,mer_northwind_saas,gen_cus_00007,5707400,INR,failed,upi,processor_error,1,2025-12-12T14:22:47.412Z,2025-12-12T14:22:17.412Z
gen_txn_000002,mer_aurora_retail,gen_cus_00002,271300,INR,succeeded,card,,1,2025-12-28T12:13:09.607Z,2025-12-28T12:12:39.607Z
```

Amounts are in the smallest currency unit, so `271300` is ₹2,713.

## Use the data

Both files work anywhere the CLI accepts `--file`:

```bash
recoverai ingest --file data/generated/transactions.json
recoverai analyze --file data/generated/transactions.csv
recoverai pipeline run --file data/generated/transactions.json
```

Batch runs are sequential. `pipeline run` over a 10,000-transaction generated dataset completes in about 7 seconds.

The generated data is synthetic fixture data, not a model of real customers. Don't use it to estimate real-world recovery rates.
