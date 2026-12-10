import { states as fixtures } from "@/components/demo/elements/states/canvas-split";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  streaming: "Writing",
  success: "Saved",
  disabled: "Read only",
});
