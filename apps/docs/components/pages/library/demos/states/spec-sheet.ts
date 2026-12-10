import { states as fixtures } from "@/components/demo/elements/states/spec-sheet";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  loading: "Empty",
  streaming: "Streaming",
});
