import { states as fixtures } from "@/components/demo/elements/states/agent-plan";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  "in-progress": "In progress",
  success: "Done",
});
