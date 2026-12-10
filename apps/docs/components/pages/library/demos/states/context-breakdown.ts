import { states as fixtures } from "@/components/demo/elements/states/context-breakdown";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Fresh thread",
  warning: "Near limit",
  overflow: "Over limit",
});
