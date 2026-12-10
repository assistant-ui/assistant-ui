import { states as fixtures } from "@/components/demo/elements/states/sources";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(
    fixtures,
    { "unsafe-url": "Unsafe URL", "icon-fallback": "No favicon" },
    ["runtime"],
  ),
];
