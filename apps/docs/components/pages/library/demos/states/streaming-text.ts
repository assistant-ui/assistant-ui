import { states as fixtures } from "@/components/demo/elements/states/streaming-text";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  streaming: "Streaming",
  success: "Complete",
});
