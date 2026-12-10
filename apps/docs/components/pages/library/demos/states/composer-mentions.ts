import { states as fixtures } from "@/components/demo/elements/states/composer-mentions";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  filtered: "Filtered",
  "no-matches": "No matches",
});
