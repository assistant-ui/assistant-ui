import { states as fixtures } from "@/components/demo/elements/states/reasoning-effort";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "not-started": "Not started",
  exhausted: "Budget spent",
});
