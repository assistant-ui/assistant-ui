import { states as fixtures } from "@/components/demo/elements/states/computer-use";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Idle",
  "first-step": "First step",
  "last-step": "Last step",
});
