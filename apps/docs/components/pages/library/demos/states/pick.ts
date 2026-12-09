import { createElement, type ComponentType } from "react";
import type { ElementStates } from "@/components/demo/elements/states/types";
import type { LibraryState, LibraryStates } from "../states";

export const DEFAULT_STATE: LibraryState = { key: "default", label: "Default" };

export const ONLY_DEFAULT: LibraryStates = [DEFAULT_STATE];

/** The /elements fixture of the state `key`. */
export function fixtureOf(fixtures: ElementStates, key: string): ComponentType {
  const Fixture = fixtures.find((state) => state.key === key)?.Component;
  if (!Fixture) throw new Error(`No "${key}" fixture`);
  return Fixture;
}

/**
 * States taken from an element's /elements fixtures by key and labelled for
 * the Library, in the order given. `only` names the variants the fixtures are
 * drawn in, when they are not drawn in every one.
 */
export function pickFixtures(
  fixtures: ElementStates,
  labels: Readonly<Record<string, string>>,
  only?: readonly string[],
): LibraryState[] {
  return Object.entries(labels).map(([key, label]): LibraryState => {
    const Fixture = fixtureOf(fixtures, key);
    const note = fixtures.find((state) => state.key === key)?.note;
    return {
      key,
      label,
      ...(note ? { note } : {}),
      ...(only ? { only } : {}),
      Component: () => createElement(Fixture),
    };
  });
}

/** The states of an element with one look: its default, then the fixtures picked. */
export function pickStates(
  fixtures: ElementStates,
  labels: Readonly<Record<string, string>>,
): LibraryStates {
  return [DEFAULT_STATE, ...pickFixtures(fixtures, labels)];
}
