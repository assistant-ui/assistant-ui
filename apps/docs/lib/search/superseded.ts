/**
 * Why a search request was cancelled: a newer query replaced it. Aborting
 * with this reason, rather than none, lets error reporting tell the
 * cancellation apart from a real failure (`isSupersededException`).
 */
export const SUPERSEDED = "Superseded by a newer search";

export const supersede = (controller: AbortController) =>
  controller.abort(new DOMException(SUPERSEDED, "AbortError"));

/** Whether an exception event's properties describe a superseded search. */
export function isSupersededException(
  properties: Record<string, unknown> | undefined,
): boolean {
  const list = properties?.["$exception_list"];
  if (!Array.isArray(list) || list.length !== 1) return false;
  const entry = list[0] as { type?: unknown; value?: unknown } | null;
  // posthog-js words a DOMException as `${name}: ${message}`.
  return (
    entry?.type === "DOMException" &&
    entry.value === `AbortError: ${SUPERSEDED}`
  );
}
