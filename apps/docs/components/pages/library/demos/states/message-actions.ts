import { states as fixtures } from "@/components/demo/elements/states/message-actions";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  copied: "Copied",
  helpful: "Helpful",
  unhelpful: "Unhelpful",
  regenerating: "Regenerating",
});
