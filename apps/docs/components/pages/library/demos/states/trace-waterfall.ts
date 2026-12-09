import { states as fixtures } from "@/components/demo/elements/states/trace-waterfall";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  streaming: "Streaming",
  success: "Completed",
  error: "Failed",
});
