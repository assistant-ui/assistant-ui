import { states as fixtures } from "@/components/demo/elements/states/markdown-text";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  streaming: "Streaming",
});
