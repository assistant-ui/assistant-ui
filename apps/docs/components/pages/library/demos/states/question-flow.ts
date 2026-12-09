import { states as fixtures } from "@/components/demo/elements/states/question-flow";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  success: "Answered",
  "partial-receipt": "Partial answers",
  "read-only": "Read only",
});
