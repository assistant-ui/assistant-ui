import { states as fixtures } from "@/components/demo/elements/states/edit-message";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  idle: "Sent",
  "no-loss": "No replies",
});
