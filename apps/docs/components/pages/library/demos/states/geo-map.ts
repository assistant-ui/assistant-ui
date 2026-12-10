import { states as fixtures } from "@/components/demo/elements/states/geo-map";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  "invalid-coordinates": "Bad coordinates",
});
