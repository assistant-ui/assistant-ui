import { states as fixtures } from "@/components/demo/elements/states/guardrail-notice";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "No alternative",
});
