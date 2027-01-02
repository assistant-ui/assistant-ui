import type { Totals } from "./tree/nodes.ts";

/** A span of time as a transcript prints it: `840ms`, `1.8s`, `2m 05s`, `1h 04m`. */
export function formatDuration(durationMs: number): string {
  const duration = Math.floor(
    Math.min(Math.max(durationMs, 0), Number.MAX_SAFE_INTEGER),
  );
  if (duration < 1000) return `${duration}ms`;
  if (duration < 60_000) {
    // 59.95s rounds to 60s, which belongs to the next unit: stay at 59.9s.
    const seconds = Math.min(Math.round(duration / 100), 599) / 10;
    return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)}s`;
  }
  const pad = (value: number) => String(value).padStart(2, "0");
  const minutes = Math.floor(duration / 60_000);
  if (minutes < 60) {
    return `${minutes}m ${pad(Math.floor((duration % 60_000) / 1000))}s`;
  }
  return `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m`;
}

const UNITS = [
  { size: 1_000, suffix: "k" },
  { size: 1_000_000, suffix: "M" },
  { size: 1_000_000_000, suffix: "B" },
  { size: 1_000_000_000_000, suffix: "T" },
] as const;

/** A token count to one decimal in the first unit that keeps it under a thousand: `950`, `48.2k`, `1M`. */
export function formatTokenCount(tokens: number): string {
  if (!(tokens >= 1_000)) return `${tokens}`;
  let label = "";
  for (const { size, suffix } of UNITS) {
    const value = Math.round((tokens / size) * 10) / 10;
    label = `${value}${suffix}`;
    if (value < 1_000) break;
  }
  return label;
}

/** A cost in US dollars: `$1.50`, or `<$0.01`. */
const formatCostUsd = (usd: number) =>
  usd > 0 && usd < 0.01 ? "<$0.01" : `$${usd.toFixed(2)}`;

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** What stands where the model's memory was replaced by a summary. */
export const COMPACTED = "The agent went on from a summary of what is above.";

/** The run's totals as they read: `Worked for 3m · 12 steps · 1.2k in · 300 out · $0.40`. */
export function totalsLine(t: Totals | undefined): string[] {
  if (!t) return [];
  const tokens = [
    t.inputTokens === undefined
      ? undefined
      : `${formatTokenCount(t.inputTokens)} in`,
    t.outputTokens === undefined
      ? undefined
      : `${formatTokenCount(t.outputTokens)} out`,
  ].filter((side) => side !== undefined);
  return [
    t.durationMs === undefined
      ? undefined
      : `Worked for ${formatDuration(t.durationMs)}`,
    t.steps === undefined
      ? undefined
      : `${t.steps} ${t.steps === 1 ? "step" : "steps"}`,
    tokens.length ? tokens.join(" · ") : undefined,
    t.costUsd === undefined ? undefined : formatCostUsd(t.costUsd),
  ].filter((fact) => fact !== undefined);
}
