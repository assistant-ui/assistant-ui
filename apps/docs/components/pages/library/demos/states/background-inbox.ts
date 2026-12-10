import { states as fixtures } from "@/components/demo/elements/states/background-inbox";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  running: "In flight",
  success: "All ready",
  error: "Failed",
  "read-only": "Read only",
});
