import { states as fixtures } from "@/components/demo/elements/states/feedback-dialog";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  filled: "Filled in",
  success: "Sent",
  disabled: "Read only",
});
