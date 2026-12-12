import { access, copyFile, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import type { Logger } from "@recoverai/core";
import { openDatabase } from "./runtime.js";
import { errorResult, type CommandResult } from "./types.js";

export const initOptionsSchema = z.object({
  force: z.boolean().optional().default(false),
});
export type InitOptions = z.infer<typeof initOptionsSchema>;

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Sets up RecoverAI: creates (and migrates) the SQLite database and reports
 * where it lives. In a checkout with `.env.example` it also copies it to
 * `.env`, refusing to overwrite an existing one unless `--force` is given,
 * since a real `.env` may already hold merchant credentials.
 */
export async function runInit(
  options: InitOptions,
  logger: Logger,
): Promise<CommandResult> {
  logger.log("debug", "init service invoked", { force: options.force });

  const cwd = process.cwd();
  const envPath = resolve(cwd, ".env");
  const envExamplePath = resolve(cwd, ".env.example");
  const messages: string[] = [`Database ready at ${openDatabase().path}.`];

  if (!(await exists(envExamplePath))) {
    messages.push(
      "No .env.example here, so no .env was created — configure with environment variables (see the README).",
    );
    return { status: "ok", command: "init", message: messages.join(" ") };
  }

  const envExists = await exists(envPath);

  if (envExists && !options.force) {
    messages.push(".env already exists — left untouched (pass --force to overwrite it).");
  } else {
    await copyFile(envExamplePath, envPath);
    messages.push(
      envExists
        ? ".env overwritten from .env.example."
        : ".env created from .env.example.",
    );
  }

  // Sanity check that .env at least parses as line-based KEY=VALUE — a
  // genuinely malformed file is worth surfacing now rather than at the
  // first config load deep inside a later command.
  const envContents = await readFile(envPath, "utf-8");
  const malformedLine = envContents
    .split("\n")
    .find(
      (line) =>
        line.trim().length > 0 && !line.trim().startsWith("#") && !line.includes("="),
    );
  if (malformedLine) {
    return errorResult(
      "init",
      `".env" has a malformed line (expected KEY=VALUE): "${malformedLine}"`,
    );
  }

  return { status: "ok", command: "init", message: messages.join(" ") };
}
