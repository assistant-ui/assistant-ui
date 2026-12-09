import { states as fixtures } from "@/components/demo/elements/states/context-display";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  warning: "Warning",
  critical: "Critical",
  overflow: "Over limit",
});
