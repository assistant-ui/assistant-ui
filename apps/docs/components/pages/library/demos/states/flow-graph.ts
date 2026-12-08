import { states as fixtures } from "@/components/demo/elements/states/flow-graph";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  pending: "Not started",
  streaming: "Streaming",
  running: "Running",
  success: "Done",
});
