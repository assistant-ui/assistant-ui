import { states as fixtures } from "@/components/demo/elements/states/web-search";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  searching: "Searching",
  partial: "Partial",
  success: "Done",
  "no-results": "No results",
});
