#!/usr/bin/env node
// Node 22 flags node:sqlite as experimental and prints a warning on every
// run; silence just that one before the CLI loads it.
const emitWarning = process.emitWarning;
process.emitWarning = (warning, ...rest) => {
  if (String(warning).includes("SQLite")) return;
  return emitWarning.call(process, warning, ...rest);
};
await import("../bundle/recoverai.js");
