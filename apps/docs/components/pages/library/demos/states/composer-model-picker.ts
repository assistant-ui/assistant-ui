import { states as fixtures } from "@/components/demo/elements/states/composer-model-picker";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  closed: "Closed",
});
