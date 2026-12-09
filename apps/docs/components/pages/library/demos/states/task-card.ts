import { states as fixtures } from "@/components/demo/elements/states/task-card";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  running: "Working",
  "requires-action": "Waiting",
  success: "Done",
  error: "Failed",
  cancelled: "Cancelled",
});
