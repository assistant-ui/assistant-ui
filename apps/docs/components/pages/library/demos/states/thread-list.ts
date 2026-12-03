import { states as fixtures } from "@/components/demo/elements/states/thread-list";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE, pickFixtures } from "./pick";

// The props-only list takes the threads it is given, so it is never loading.
export const states: LibraryStates = [
  DEFAULT_STATE,
  ...pickFixtures(fixtures, { loading: "Loading", empty: "Empty" }, [
    "runtime",
  ]),
];
