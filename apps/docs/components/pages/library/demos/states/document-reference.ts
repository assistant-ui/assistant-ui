import { states as fixtures } from "@/components/demo/elements/states/document-reference";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "read-only": "Read only",
});
