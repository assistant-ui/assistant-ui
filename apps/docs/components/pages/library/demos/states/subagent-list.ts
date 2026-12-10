import { states as fixtures } from "@/components/demo/elements/states/subagent-list";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  starting: "Starting",
  partial: "Partly done",
  summarizing: "Summarizing",
});
