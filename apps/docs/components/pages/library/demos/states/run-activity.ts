import { states as fixtures } from "@/components/demo/elements/states/run-activity";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  running: "Running",
  "requires-action": "Needs input",
  success: "Completed",
  cancelled: "Stopped",
  error: "Failed",
});
