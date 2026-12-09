import { states as fixtures } from "@/components/demo/elements/states/composer-context";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Fresh thread",
  warning: "Near limit",
  full: "Full",
});
