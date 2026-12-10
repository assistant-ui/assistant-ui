import { states as fixtures } from "@/components/demo/elements/states/prompt-library";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  filtered: "Filtered",
  "no-matches": "No matches",
  "no-selection": "No selection",
});
