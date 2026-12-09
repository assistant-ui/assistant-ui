import { states as fixtures } from "@/components/demo/elements/states/code-runner";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  idle: "Not run",
  running: "Running",
  error: "Failed",
  "empty-output": "No output",
  "read-only": "Read only",
});
