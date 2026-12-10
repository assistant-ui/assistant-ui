import { states as fixtures } from "@/components/demo/elements/states/map-answer";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  "read-only": "Read only",
});
