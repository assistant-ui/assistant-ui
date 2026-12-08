import { states as fixtures } from "@/components/demo/elements/states/activity-graph";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
});
