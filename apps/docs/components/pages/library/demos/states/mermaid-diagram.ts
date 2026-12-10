import { states as fixtures } from "@/components/demo/elements/states/mermaid-diagram";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  streaming: "Streaming",
  partial: "Incomplete",
});
