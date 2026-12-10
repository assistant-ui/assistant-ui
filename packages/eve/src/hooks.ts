"use client";

import { useAui } from "@assistant-ui/store";
import { eveExtras } from "./eveExtras";
import type { EveRuntimeExtras } from "./eveExtras";

const EMPTY_EVENTS: EveRuntimeExtras["events"] = Object.freeze([]);

/** Read the last Eve session error from the runtime extras. */
export const useEveError = () => eveExtras.useExtras((e) => e.error, undefined);

/**
 * Read the current Eve session cursor from the runtime extras. Persist it to
 * resume the session later via `initialSession`. `undefined` when no session
 * exists yet or outside an Eve runtime.
 *
 * With `cloud`, each cloud thread already keeps its session, so there is nothing to persist.
 */
export const useEveSession = (): EveRuntimeExtras["session"] | undefined =>
  eveExtras.useExtras((e) => e.session, undefined);

/**
 * Read the authoritative Eve server event stream from the runtime extras.
 * Defaults to an empty array outside an Eve runtime.
 */
export const useEveEvents = (): EveRuntimeExtras["events"] =>
  eveExtras.useExtras((e) => e.events, EMPTY_EVENTS);

/** Read Eve's current session view. */
export const useEveView = (): EveRuntimeExtras["view"] | undefined =>
  eveExtras.useExtras((e) => e.view, undefined);

/** Submit answers through Eve's native interaction API. */
export const useEveRespond = (): EveRuntimeExtras["respond"] => {
  const aui = useAui();
  return (...args) => eveExtras.get(aui).respond(...args);
};

/** Send a message through Eve's native API, including its `turnPolicy` options. */
export const useEveSend = (): EveRuntimeExtras["send"] => {
  const aui = useAui();
  return (...args) => eveExtras.get(aui).send(...args);
};

/**
 * Returns a function that starts a new Eve session: it stops reading the
 * current session and clears its events and messages, without cancelling a
 * turn still running on the server. Pending staged messages are discarded.
 * Safe to render
 * outside an Eve runtime; invoking the returned function there throws.
 *
 * With `cloud`, it starts a new thread instead, leaving the current thread and its session in the list.
 */
export const useEveReset = () => {
  const aui = useAui();
  return () => eveExtras.get(aui).reset();
};
