import { states as fixtures } from "@/components/demo/elements/states/inline-citation";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  open: "Open",
});
