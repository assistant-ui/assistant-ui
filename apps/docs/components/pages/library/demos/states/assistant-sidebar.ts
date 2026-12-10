import { states as fixtures } from "@/components/demo/elements/states/assistant-sidebar";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  streaming: "Streaming",
  error: "Error",
});
