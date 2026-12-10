import { states as fixtures } from "@/components/demo/elements/states/memory-chips";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "existing-only": "Nothing new",
  updated: "Updated",
  empty: "Empty",
  "read-only": "Read only",
});
