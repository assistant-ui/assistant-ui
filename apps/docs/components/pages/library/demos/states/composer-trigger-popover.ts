import { states as fixtures } from "@/components/demo/elements/states/composer-trigger-popover";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  categories: "Categories",
  search: "Filtered",
  "no-matches": "No matches",
  loading: "Loading",
});
