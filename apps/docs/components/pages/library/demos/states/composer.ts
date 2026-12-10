import { states as fixtures } from "@/components/demo/elements/states/composer";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  ready: "Ready",
  streaming: "Streaming",
});
