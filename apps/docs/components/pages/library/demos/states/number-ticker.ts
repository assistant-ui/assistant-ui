import { states as fixtures } from "@/components/demo/elements/states/number-ticker";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  zero: "Zero",
});
