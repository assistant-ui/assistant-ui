import { states as fixtures } from "@/components/demo/elements/states/directive-text";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  partial: "Streaming",
});
