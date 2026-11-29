import { useSyncExternalStore } from "react";

/** When each chat last had a message, kept here because the in-memory chat list does not record it. */
let times: Readonly<Record<string, number>> = {};
const listeners = new Set<() => void>();

export function touchChat(id: string) {
  times = { ...times, [id]: Date.now() };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useChatTimes() {
  return useSyncExternalStore(
    subscribe,
    () => times,
    () => times,
  );
}
