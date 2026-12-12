import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createSqliteDatabase, type SqliteDatabase } from "@recoverai/database/sqlite";

/**
 * Finds `segments` under the nearest ancestor of the working directory that
 * has them: the repo root under `next dev`/`next start` (cwd `apps/web`) and
 * root-level `vitest` (cwd = repo root), and `/var/task` on Vercel, where the
 * files are traced in by next.config.ts.
 */
export function findRepoPath(...segments: readonly string[]): string {
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    const candidate = join(dir, ...segments);
    if (existsSync(candidate)) return candidate;
    if (dirname(dir) === dir)
      throw new Error(`Could not find ${join(...segments)} above ${process.cwd()}.`);
  }
}

function databasePath(): string {
  const url = process.env.DATABASE_URL;
  if (url) {
    // Never echo the URL — it may contain a password.
    if (!url.startsWith("file:"))
      throw new Error("DATABASE_URL must be a file: URL (RecoverAI uses SQLite).");
    return resolve(url.slice("file:".length));
  }
  return join(findRepoPath("packages", "database", "prisma"), "dev.db");
}

const cache = globalThis as { recoveraiDatabase?: SqliteDatabase };

/** The dashboard's database (node:sqlite — no Prisma engine at runtime), opened and migrated once per server process. */
export function getDatabase(): SqliteDatabase {
  cache.recoveraiDatabase ??= createSqliteDatabase({
    path: databasePath(),
    migrationsDir: findRepoPath("packages", "database", "prisma", "migrations"),
  });
  return cache.recoveraiDatabase;
}
