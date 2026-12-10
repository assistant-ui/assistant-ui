import { states as fixtures } from "@/components/demo/elements/states/confidence-marker";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  grounded: "Sourced claim",
  inferred: "Inferred claim",
  uncertain: "Guess",
  "all-grounded": "All sourced",
});
