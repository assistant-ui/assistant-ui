import { states as fixtures } from "@/components/demo/elements/states/conversation-search";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  "no-matches": "No matches",
});
