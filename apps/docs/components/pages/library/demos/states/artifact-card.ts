import { states as fixtures } from "@/components/demo/elements/states/artifact-card";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  starting: "Just started",
  streaming: "Writing",
  success: "Written",
});
