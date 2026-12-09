import { states as fixtures } from "@/components/demo/elements/states/todo-list";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  "not-started": "Not started",
  overflow: "Folded",
  error: "Failed",
  success: "Done",
});
