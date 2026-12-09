import { states as fixtures } from "@/components/demo/elements/states/permission-grant";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  session: "This session",
  always: "Always",
  denied: "Denied",
  "read-only": "Read only",
});
