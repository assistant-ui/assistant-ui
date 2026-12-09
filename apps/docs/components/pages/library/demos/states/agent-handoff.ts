import { states as fixtures } from "@/components/demo/elements/states/agent-handoff";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "in-progress": "Handing off",
  success: "Settled",
});
