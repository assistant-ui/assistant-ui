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
const gzipSizes = new Map<string, number>();
const gzipSize = (chunk: string) => {
  let size = gzipSizes.get(chunk);
  if (size === undefined) {
    size = gzipSync(readFileSync(path.join(PUBLIC_ROOT, chunk))).length;
    gzipSizes.set(chunk, size);
  }
  return size;
};
const results = checkBudgets(
  [...routes].map(([route, chunks]) => ({
    route,
    firstLoadChunkPaths: [...chunks],
  })),
  gzipSize,
);
const { ok, report } = formatBudgetReport(results);
console.log(report);
for (const { route, gzipBytes, budget } of results) {
  if (gzipBytes === null || gzipBytes <= budget) continue;
  const heaviest = [...routes.get(route)!]
    .map((chunk) => [chunk, gzipSize(chunk)] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
  console.log(`\nHeaviest first-load chunks of ${route}:`);
  for (const [chunk, size] of heaviest)
    console.log(`  ${(size / 1000).toFixed(1).padStart(7)} kB  ${chunk}`);
}
if (!ok) process.exitCode = 1;
