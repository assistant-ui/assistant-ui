import { states as fixtures } from "@/components/demo/elements/states/shared-conversation";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  "single-turn": "No reply",
});
