import { createStore } from "./store";

/** A model picked for one regenerate only; the next request uses it once. */
export const nextModel = createStore<string | null>(null);

export function takeNextModel() {
  const id = nextModel.get();
  if (id) nextModel.set(null);
  return id;
}
