import { states as fixtures } from "@/components/demo/elements/states/thread-list-sidebar";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  loading: "Loading",
  empty: "Empty",
  collapsed: "Collapsed",
});
