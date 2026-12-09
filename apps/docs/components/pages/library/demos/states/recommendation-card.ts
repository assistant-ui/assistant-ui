import { states as fixtures } from "@/components/demo/elements/states/recommendation-card";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "requires-action": "Pending",
  success: "Accepted",
});
