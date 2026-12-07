import { clamp } from "./range";

/**
 * A span of time as the elements print it: `840ms`, `1.8s`, `2m 05s`,
 * `1h 04m`.
 */
export function formatDuration(durationMs: number): string {
  const duration = Math.floor(clamp(durationMs, 0, Number.MAX_SAFE_INTEGER));
  if (duration < 1000) return `${duration}ms`;
  if (duration < 60_000) {
    const seconds = Math.round(duration / 100) / 10;
    return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)}s`;
  }

  const pad = (value: number) => String(value).padStart(2, "0");
  const minutes = Math.floor(duration / 60_000);
  if (minutes < 60) {
    return `${minutes}m ${pad(Math.floor((duration % 60_000) / 1000))}s`;
  }
  return `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m`;
}
