import { states as fixtures } from "@/components/demo/elements/states/orb";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

// Only the live session is one orb; the palettes variant is a grid of them.
export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(
    fixtures,
    {
      idle: "Idle",
      connecting: "Connecting",
      listening: "Listening",
      muted: "Muted",
    },
    ["session"],
  ),
];
