import { states as fixtures } from "@/components/demo/elements/states/score-breakdown";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  streaming: "Streaming",
  mixed: "Mixed",
  failing: "Failing",
});
