"use client";

import { Chart } from "@/components/assistant-ui/elements/chart";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRow,
} from "@/components/assistant-ui/elements/data-table";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { cn } from "@/lib/utils";
import { card, revealed, useSceneClock } from "./stage";

const DATA_QUESTION = "Which plans drove Q3 growth?";

const NEW_MRR = [3, 7, 11, 16, 21, 27, 33, 40, 47, 56, 66, 80] as const;

const PLAN_COLUMNS = [
  { key: "plan", label: "Plan", priority: "primary", sortable: false },
  {
    key: "added",
    label: "Added",
    format: { kind: "currency", currency: "USD", compact: true },
    sortable: false,
  },
  {
    key: "change",
    label: "Change",
    format: { kind: "delta", decimals: 0, unit: "%" },
    sortable: false,
  },
] as const satisfies readonly DataTableColumn[];

const PLAN_ROWS = [
  { plan: "Team", added: 46_000, change: 42 },
  { plan: "Pro", added: 29_000, change: 24 },
  { plan: "Starter", added: 5_000, change: -6 },
] as const satisfies readonly DataTableRow[];

/** A Chart drawing in under a typed question, with Thinking Indicator; a Data Table in front. */
export function DataScene() {
  const askedAt = 300 + DATA_QUESTION.length * 40 + 200;
  const chartAt = askedAt + 1300;
  const chartEnd = chartAt + NEW_MRR.length * 110;
  const tableAt = chartEnd + 300;
  const tableEnd = tableAt + PLAN_ROWS.length * 350;
  const t = useSceneClock(tableEnd + 200);
  const typed = revealed(t, 300, 40, DATA_QUESTION.length);
  const points = Math.max(1, revealed(t, chartAt, 110, NEW_MRR.length));
  const rows = revealed(t, tableAt, 350, PLAN_ROWS.length) + 1;

  return (
    <>
      <div
        className={cn(
          card,
          "absolute top-4 right-4 left-10 flex flex-col overflow-hidden rounded-(--radius-thread)",
        )}
      >
        <div className="border-foreground/10 flex min-h-[2.4rem] items-center border-b px-4 py-2.5 text-[12px] font-medium">
          <span>
            <span>{DATA_QUESTION.slice(0, typed)}</span>
            {t < askedAt && t >= 300 ? (
              <span className="ms-px inline-block h-[1.1em] w-px translate-y-[0.2em] bg-blue-500" />
            ) : null}
          </span>
        </div>
        <div className="h-[12rem]">
          {t >= askedAt && t < chartAt ? (
            <ThinkingIndicator
              label="Querying billing.subscriptions"
              className="p-4 text-xs"
            />
          ) : null}
          {t >= chartAt ? (
            <Chart
              className="fade-in animate-in max-w-none rounded-none border-0 bg-transparent duration-300 dark:bg-transparent"
              label="New MRR · Q3"
              value={`$${NEW_MRR[points - 1] ?? 0}K`}
              delta={t >= chartEnd ? "+31% vs Q2" : undefined}
              points={NEW_MRR}
              visibleCount={points}
              variant="area"
            />
          ) : null}
        </div>
      </div>
      {t >= tableAt ? (
        <DataTable
          className={cn(
            card,
            "fade-in slide-in-from-bottom-2 animate-in pointer-events-none absolute top-[14rem] left-4 w-[16.5rem] rounded-(--radius-thread) duration-300 [&>[role=list]]:hidden [&>table]:table",
          )}
          columns={PLAN_COLUMNS}
          rows={PLAN_ROWS.slice(0, rows)}
          rowKey="plan"
          caption="New MRR by plan, Q3"
        />
      ) : null}
    </>
  );
}
