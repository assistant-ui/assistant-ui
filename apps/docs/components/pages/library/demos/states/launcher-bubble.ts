import { states as fixtures } from "@/components/demo/elements/states/launcher-bubble";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  closed: "Closed",
  unread: "Unread",
  open: "Open",
  "read-only": "Read only",
});
