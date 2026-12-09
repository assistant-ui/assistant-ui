import { states as fixtures } from "@/components/demo/elements/states/schedule-card";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Never run",
  disabled: "Paused",
  error: "Failing",
});
