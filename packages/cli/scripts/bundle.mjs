// Builds the publishable CLI: one ESM file with every @recoverai/* package
// inlined, plus the migrations and sample data it reads at runtime.
// Runtime dependencies (package.json "dependencies") stay external.
import { cpSync, readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const pkg = JSON.parse(readFileSync(at("../package.json"), "utf8"));

rmSync(at("../bundle"), { recursive: true, force: true });

await build({
  entryPoints: [at("../src/index.ts")],
  outfile: at("../bundle/recoverai.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: [...Object.keys(pkg.dependencies), "@prisma/client"],
  logLevel: "warning",
});

cpSync(at("../../database/prisma/migrations"), at("../bundle/migrations"), {
  recursive: true,
  filter: (src) => !src.endsWith("migration_lock.toml"),
});
cpSync(at("../../../data/samples"), at("../bundle/data/samples"), { recursive: true });
cpSync(at("../../../data/demo"), at("../bundle/data/demo"), { recursive: true });
cpSync(at("../../../LICENSE"), at("../LICENSE"));

const bundled = readFileSync(at("../bundle/recoverai.js"), "utf8");
if (bundled.includes("@prisma/client"))
  throw new Error("bundle must not import @prisma/client");
console.log("bundle/recoverai.js ready");
