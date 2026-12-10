import { states as fixtures } from "@/components/demo/elements/states/model-selector";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(
    fixtures,
    { open: "Open", empty: "No selection", "no-matches": "No matches" },
    ["runtime"],
  ),
];
