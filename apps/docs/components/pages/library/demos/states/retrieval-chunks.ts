import { states as fixtures } from "@/components/demo/elements/states/retrieval-chunks";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  searching: "Retrieving",
  partial: "Partial",
  empty: "Empty",
  "low-confidence": "Low scores",
});
