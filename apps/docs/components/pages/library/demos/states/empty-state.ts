import { states as fixtures } from "@/components/demo/elements/states/empty-state";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  disabled: "Disabled",
});
