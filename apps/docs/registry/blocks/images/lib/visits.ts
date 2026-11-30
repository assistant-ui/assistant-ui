import { createStore, useStore } from "./store";

/* Where the person has been in this visit, for the sidebar's back and forward buttons. */

export type Place =
  | { kind: "chat"; id: string }
  | { kind: "page"; key: string };

const LIMIT = 50;

const visits = createStore<{ stack: readonly Place[]; index: number }>({
  stack: [],
  index: -1,
});

export const useVisits = () => useStore(visits);

const same = (a: Place, b: Place) =>
  a.kind === "chat"
    ? b.kind === "chat" && a.id === b.id
    : b.kind === "page" && a.key === b.key;

/** Records a place; going somewhere new drops the places ahead of this one. */
export function visit(place: Place) {
  const { stack, index } = visits.get();
  const current = stack[index];
  if (current && same(current, place)) return;
  const next = [...stack.slice(0, index + 1), place].slice(-LIMIT);
  visits.set({ stack: next, index: next.length - 1 });
}

/** Moves back (-1) or forward (1) and returns the place to show, if there is one. */
export function step(delta: -1 | 1): Place | undefined {
  const { stack, index } = visits.get();
  const target = stack[index + delta];
  if (!target) return undefined;
  visits.set({ stack, index: index + delta });
  return target;
}
