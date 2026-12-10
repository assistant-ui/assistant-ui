import { states as fixtures } from "@/components/demo/elements/states/elicitation-form";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "missing-required": "Missing field",
  accepted: "Sent",
  declined: "Declined",
});
