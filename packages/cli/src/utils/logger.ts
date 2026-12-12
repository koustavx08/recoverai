import type { Logger, LogLevel } from "@recoverai/core";

/**
 * Minimal console-backed implementation of the core `Logger` port.
 * Everything goes to stderr, regardless of level — stdout is reserved for
 * a command's actual output (an ingestion summary, an analysis table, or
 * `--json`), which must stay parseable when piped into another tool.
 * `debug`/`info` trace the pipeline's internals and only print with
 * `DEBUG=1`; warnings and errors always print.
 */
export class CliLogger implements Logger {
  constructor(
    private readonly verbose: boolean = /^(1|true)$/i.test(process.env.DEBUG ?? ""),
  ) {}

  log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    if (!this.verbose && (level === "debug" || level === "info")) return;
    const line = `[${level}] ${message}`;
    const payload = context ? [line, context] : [line];
    console.error(...payload);
  }
}
