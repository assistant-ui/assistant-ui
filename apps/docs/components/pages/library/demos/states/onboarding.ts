import { states as fixtures } from "@/components/demo/elements/states/onboarding";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "middle-step": "Middle step",
  "last-step": "Last step",
});
