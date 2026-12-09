import { states as fixtures } from "@/components/demo/elements/states/agent-status";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  running: "Working",
  "requires-action": "Waiting",
  success: "Done",
  error: "Failed",
});
