import { states as fixtures } from "@/components/demo/elements/states/assistant-modal";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  closed: "Closed",
  empty: "Empty",
  streaming: "Streaming",
  error: "Error",
});
