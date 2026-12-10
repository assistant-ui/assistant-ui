import { states as fixtures } from "@/components/demo/elements/states/diagram";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "zoomed-in": "Zoomed in",
  "zoomed-out": "Zoomed out",
});
