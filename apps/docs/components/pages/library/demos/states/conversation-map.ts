import { states as fixtures } from "@/components/demo/elements/states/conversation-map";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(fixtures, { "in-progress": "In progress" }, ["runtime"]),
];
