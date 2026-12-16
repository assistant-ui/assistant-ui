import { readFileSync } from "node:fs";
import path from "node:path";
import {
  checkHtmlBudget,
  formatHtmlBudgetReport,
  type PageWeight,
} from "./html-budget.mts";
import { DIAGNOSTICS_ROOT } from "./farm-output.mts";

const pages = JSON.parse(
  readFileSync(path.join(DIAGNOSTICS_ROOT, "production-pages.json"), "utf8"),
) as PageWeight[];
if (pages.length === 0)
  throw new Error(
    "No production pages were measured. Run collect:production first.",
  );
const { ok, report } = formatHtmlBudgetReport(checkHtmlBudget(pages));
console.log(report);
if (!ok) process.exitCode = 1;
