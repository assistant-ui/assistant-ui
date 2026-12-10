import { states as fixtures } from "@/components/demo/elements/states/thread";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  streaming: "Streaming",
  "requires-action": "Needs action",
  error: "Error",
});
