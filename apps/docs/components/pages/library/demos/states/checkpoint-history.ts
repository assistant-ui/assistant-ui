import { states as fixtures } from "@/components/demo/elements/states/checkpoint-history";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  latest: "At latest",
  restored: "Restored",
  "read-only": "Read only",
});
