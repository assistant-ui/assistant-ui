import { states as fixtures } from "@/components/demo/elements/states/agent-card";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  success: "Connected",
});
