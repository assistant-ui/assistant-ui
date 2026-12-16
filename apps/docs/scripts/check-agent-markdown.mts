import { readFileSync } from "node:fs";
import path from "node:path";
import {
  checkLLMsFull,
  summarizeAgentMarkdownProblems,
} from "../lib/agent-markdown-check.ts";
import { DIAGNOSTICS_ROOT } from "./farm-output.mts";

const text = readFileSync(path.join(DIAGNOSTICS_ROOT, "llms-full.txt"), "utf8");
const { ok, pageCount, problems, blocking } = checkLLMsFull(text);
console.log(
  `Agent markdown: ${pageCount} pages, ${(Buffer.byteLength(text) / 1e6).toFixed(2)} MB from the production server.`,
);
if (problems.length > 0) console.log(summarizeAgentMarkdownProblems(problems));
for (const problem of blocking.slice(0, 50))
  console.error(`  ${problem.url}: ${problem.kind} ${problem.detail}`);
if (!ok) {
  console.error(
    "Every element a docs page shows must reach its markdown as text: see the agent markdown rule in apps/docs/AGENTS.md.",
  );
  process.exitCode = 1;
}
