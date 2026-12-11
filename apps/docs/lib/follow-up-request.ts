/**
 * The body the docs chats send to `/api/suggestions`: the last few turns of a
 * conversation as plain text. The route owns the prompt around them, so the
 * endpoint only ever suggests follow-ups and cannot run a client's prompt.
 */

export type FollowUpTurn = { role: "user" | "assistant"; text: string };

/** Turns the route reads, newest last. */
export const MAX_FOLLOW_UP_TURNS = 6;
/** Characters the route reads from each turn. */
export const MAX_FOLLOW_UP_TURN_CHARS = 1_500;

/**
 * The turns in `value`, bounded, or `undefined` when it is not a list of
 * turns or holds no text.
 */
export function readFollowUpTurns(value: unknown): FollowUpTurn[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const turns: FollowUpTurn[] = [];
  for (const entry of value.slice(-MAX_FOLLOW_UP_TURNS)) {
    if (typeof entry !== "object" || entry === null) return undefined;
    const { role, text } = entry as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof text !== "string")
      return undefined;
    // Cut on a code point boundary, never inside a surrogate pair.
    // (A code point is at most two UTF-16 units, so the first slice keeps
    // every code point the second one needs.)
    const trimmed = Array.from(
      text.trim().slice(0, MAX_FOLLOW_UP_TURN_CHARS * 2),
    )
      .slice(0, MAX_FOLLOW_UP_TURN_CHARS)
      .join("");
    if (trimmed) turns.push({ role, text: trimmed });
  }
  return turns.length > 0 ? turns : undefined;
}
