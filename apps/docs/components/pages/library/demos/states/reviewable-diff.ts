import { states as fixtures } from "@/components/demo/elements/states/reviewable-diff";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  partial: "In review",
  ready: "Ready",
  "all-discarded": "All discarded",
  "read-only": "Read only",
});
