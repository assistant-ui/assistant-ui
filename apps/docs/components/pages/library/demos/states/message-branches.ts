import { states as fixtures } from "@/components/demo/elements/states/message-branches";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  "last-branch": "Last branch",
  single: "One version",
});
