import { states as fixtures } from "@/components/demo/elements/states/thread-search";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  filtered: "Filtered",
  "no-matches": "No matches",
  "read-only": "Read only",
});
