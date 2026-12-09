import { states as fixtures } from "@/components/demo/elements/states/tool-call";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  running: "Running",
  expanded: "Expanded",
  failed: "Failed",
});
