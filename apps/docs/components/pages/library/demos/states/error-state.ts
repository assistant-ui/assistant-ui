import { states as fixtures } from "@/components/demo/elements/states/error-state";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  retrying: "Retrying",
  network: "Network error",
});
