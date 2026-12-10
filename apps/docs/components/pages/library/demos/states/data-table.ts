import { states as fixtures } from "@/components/demo/elements/states/data-table";
import { pickStates } from "./pick";

export const states = pickStates(fixtures, {
  empty: "Empty",
  partial: "Missing values",
});
