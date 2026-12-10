import { states as fixtures } from "@/components/demo/elements/states/read-aloud";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  ready: "Not started",
  playing: "Playing",
  paused: "Paused",
  success: "Finished",
});
