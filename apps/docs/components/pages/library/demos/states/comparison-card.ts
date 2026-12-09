import { states as fixtures } from "@/components/demo/elements/states/comparison-card";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "no-pick": "No pick",
});
