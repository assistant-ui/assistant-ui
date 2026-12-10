import { states as fixtures } from "@/components/demo/elements/states/chat-panel";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  pending: "Waiting",
  streaming: "Streaming",
  disabled: "Disabled",
});
