import { states as fixtures } from "@/components/demo/elements/states/syntax-highlighter";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "unknown-language": "Unregistered",
});
