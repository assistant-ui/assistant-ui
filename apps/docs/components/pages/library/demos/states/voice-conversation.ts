import { states as fixtures } from "@/components/demo/elements/states/voice-conversation";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  connecting: "Connecting",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  muted: "Muted",
  disabled: "Disabled",
});
