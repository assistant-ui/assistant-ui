import { readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { checkBudgets, formatBudgetReport } from "./bundle-budget.mts";
import { DIAGNOSTICS_ROOT, PUBLIC_ROOT } from "./farm-output.mts";

const pages = JSON.parse(
  readFileSync(path.join(DIAGNOSTICS_ROOT, "production-pages.json"), "utf8"),
) as { pattern: string; firstLoadChunkPaths: string[] }[];
const routes = new Map<string, Set<string>>();
for (const page of pages) {
  const chunks = routes.get(page.pattern) ?? new Set<string>();
  for (const chunk of page.firstLoadChunkPaths) chunks.add(chunk);
  routes.set(page.pattern, chunks);
}
const results = checkBudgets(
  [...routes].map(([route, chunks]) => ({
    route,
    firstLoadChunkPaths: [...chunks],
  })),
  (chunk) => gzipSync(readFileSync(path.join(PUBLIC_ROOT, chunk))).length,
);
const { ok, report } = formatBudgetReport(results);
console.log(report);
if (!ok) process.exitCode = 1;
