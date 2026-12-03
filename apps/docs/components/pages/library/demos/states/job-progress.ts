import { states as fixtures } from "@/components/demo/elements/states/job-progress";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  starting: "Starting",
  running: "Running",
  success: "Done",
  partial: "Partial",
  error: "Failed",
  cancelled: "Cancelled",
});
