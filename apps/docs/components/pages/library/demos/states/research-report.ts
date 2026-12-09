import { states as fixtures } from "@/components/demo/elements/states/research-report";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  outline: "Outline",
  partial: "Partial",
  success: "Done",
});
