import { states as fixtures } from "@/components/demo/elements/states/regenerate-menu";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  closed: "Closed",
  "read-only": "Read only",
});
