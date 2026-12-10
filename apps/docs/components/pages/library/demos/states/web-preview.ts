import { states as fixtures } from "@/components/demo/elements/states/web-preview";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  loading: "Loading",
  loaded: "Loaded",
});
