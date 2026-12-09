import { states as fixtures } from "@/components/demo/elements/states/quota-banner";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  plenty: "Plenty left",
  "nearly-out": "Nearly out",
  exhausted: "Exhausted",
});
