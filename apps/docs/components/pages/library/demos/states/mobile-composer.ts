import { states as fixtures } from "@/components/demo/elements/states/mobile-composer";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "keyboard-open": "Focused",
  typed: "Ready",
  running: "Running",
  disabled: "Disabled",
});
