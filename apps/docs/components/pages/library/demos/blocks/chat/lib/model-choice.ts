import { useSyncExternalStore } from "react";
import data from "../app/chat/data.json";

/** The model the next message is sent to. */
let chosen = data.models[0]!.id;
const listeners = new Set<() => void>();

export function getModel() {
  return chosen;
}

export function chooseModel(id: string) {
  chosen = id;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useModel() {
  return useSyncExternalStore(subscribe, getModel, getModel);
}
