import { states as fixtures } from "@/components/demo/elements/states/settings-panel";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "read-only": "Read only",
});
