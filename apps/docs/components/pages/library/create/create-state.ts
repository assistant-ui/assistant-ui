"use client";

import { parseAsArrayOf, parseAsString, throttle, useQueryStates } from "nuqs";
import { useCallback, useMemo } from "react";
import {
  PRESETS,
  configMatchesPreset,
  getPresetById,
} from "@/components/pages/playground/presets";
import {
  BORDER_RADIUSES,
  type BuilderConfig,
  DEFAULT_CONFIG,
  FONT_FAMILIES,
  MESSAGE_SPACINGS,
  type ThemeColor,
} from "@/components/pages/playground/types";
import { parseAsConfig, parseAsPreset } from "@/lib/playground-url-state";
import {
  type CreateComponentGroup,
  type CreateState,
  type CreateTemplate,
  DEFAULT_TEMPLATE,
} from "./create-types";

const createSearchParams = {
  t: parseAsString,
  preset: parseAsPreset,
  c: parseAsConfig,
  add: parseAsArrayOf(parseAsString, ","),
};

export const sameColor = (a: ThemeColor, b: ThemeColor) =>
  a.light.toLowerCase() === b.light.toLowerCase() &&
  a.dark.toLowerCase() === b.dark.toLowerCase();

export const PRESET_ACCENTS: readonly { name: string; color: ThemeColor }[] =
  PRESETS.reduce<{ name: string; color: ThemeColor }[]>((list, preset) => {
    const color = preset.config.styles.colors.accent;
    if (!list.some((entry) => sameColor(entry.color, color)))
      list.push({ name: preset.name, color });
    return list;
  }, []);

const pick = <T>(options: readonly T[]): T =>
  options[Math.floor(Math.random() * options.length)]!;

function shuffleLook(config: BuilderConfig): BuilderConfig {
  return {
    ...config,
    styles: {
      ...config.styles,
      colors: { ...config.styles.colors, accent: pick(PRESET_ACCENTS).color },
      borderRadius: pick(BORDER_RADIUSES).value,
      fontFamily: pick(FONT_FAMILIES).value,
      messageSpacing: pick(MESSAGE_SPACINGS).value,
    },
  };
}

const lookParams = (config: BuilderConfig) => {
  const preset = configMatchesPreset(config);
  if (preset?.id === "default") return { preset: null, c: null };
  if (preset) return { preset: preset.id, c: null };
  return { preset: null, c: config };
};

export type CreateStateApi = {
  state: CreateState;
  setTemplate: (name: string) => void;
  setConfig: (config: BuilderConfig) => void;
  setAdd: (names: string[]) => void;
  shuffle: () => void;
  reset: () => void;
};

export function useCreateState({
  templates,
  components,
}: {
  templates: readonly CreateTemplate[];
  components: readonly CreateComponentGroup[];
}): CreateStateApi {
  const [params, setParams] = useQueryStates(createSearchParams, {
    history: "replace",
    shallow: true,
    limitUrlUpdates: throttle(300),
  });

  const templateNames = useMemo(
    () => new Set(templates.map((template) => template.name)),
    [templates],
  );
  const componentNames = useMemo(
    () =>
      new Set(
        components.flatMap((group) => group.items.map((item) => item.name)),
      ),
    [components],
  );

  const known = useCallback(
    (names: readonly string[]) => [
      ...new Set(names.filter((name) => componentNames.has(name))),
    ],
    [componentNames],
  );

  const state = useMemo<CreateState>(
    () => ({
      template:
        params.t && templateNames.has(params.t) ? params.t : DEFAULT_TEMPLATE,
      config: params.preset
        ? (getPresetById(params.preset)?.config ?? DEFAULT_CONFIG)
        : (params.c ?? DEFAULT_CONFIG),
      add: known(params.add ?? []),
    }),
    [params.t, params.preset, params.c, params.add, templateNames, known],
  );

  const setTemplate = useCallback(
    (name: string) => {
      void setParams({
        t: name === DEFAULT_TEMPLATE || !templateNames.has(name) ? null : name,
      });
    },
    [setParams, templateNames],
  );

  const setConfig = useCallback(
    (config: BuilderConfig) => {
      void setParams(lookParams(config));
    },
    [setParams],
  );

  const setAdd = useCallback(
    (names: string[]) => {
      const add = known(names);
      void setParams({ add: add.length > 0 ? add : null });
    },
    [setParams, known],
  );

  const shuffle = useCallback(() => {
    const current = JSON.stringify(state.config);
    let next = shuffleLook(state.config);
    for (let tries = 0; tries < 8 && JSON.stringify(next) === current; tries++)
      next = shuffleLook(state.config);
    void setParams(lookParams(next));
  }, [setParams, state.config]);

  const reset = useCallback(() => {
    void setParams({ t: null, preset: null, c: null, add: null });
  }, [setParams]);

  return { state, setTemplate, setConfig, setAdd, shuffle, reset };
}
