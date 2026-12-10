import { states as fixtures } from "@/components/demo/elements/states/composer-voice";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  recording: "Recording",
  transcribing: "Transcribing",
  success: "Transcribed",
});
