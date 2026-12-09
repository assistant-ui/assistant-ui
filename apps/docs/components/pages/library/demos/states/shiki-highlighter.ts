import { states as fixtures } from "@/components/demo/elements/states/shiki-highlighter";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  streaming: "Streaming",
});
