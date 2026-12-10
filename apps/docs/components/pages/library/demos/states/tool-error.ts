import { states as fixtures } from "@/components/demo/elements/states/tool-error";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  retrying: "Retrying",
  "final-attempt": "Final attempt",
  "no-skip": "Required",
});
