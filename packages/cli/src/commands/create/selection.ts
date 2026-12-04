import * as p from "@clack/prompts";
import { logger } from "../../lib/utils/logger";
import { isLoopbackHostname } from "../../lib/cloud-url";
import {
  PROJECT_METADATA,
  exampleNames,
  templateNames,
  type ProjectMetadata,
} from "./metadata";

export async function resolveProject(params: {
  template?: string;
  example?: string;
  stdinIsTTY?: boolean;
  select?: typeof p.select;
  isCancel?: typeof p.isCancel;
}): Promise<ProjectMetadata | null> {
  const {
    template,
    example,
    stdinIsTTY = process.stdin.isTTY,
    select = p.select,
    isCancel = p.isCancel,
  } = params;

  if (template !== undefined) {
    const meta = PROJECT_METADATA.find(
      (m) => m.name === template && m.category === "template",
    );
    if (!meta) {
      logger.error(`Unknown template: ${template}`);
      logger.info(`Available templates: ${templateNames.join(", ")}`);
      process.exit(1);
    }
    return meta;
  }

  if (example !== undefined) {
    const meta = PROJECT_METADATA.find(
      (m) => m.name === example && m.category === "example",
    );
    if (!meta) {
      logger.error(`Unknown example: ${example}`);
      logger.info(`Available examples: ${exampleNames.join(", ")}`);
      process.exit(1);
    }
    return meta;
  }

  if (!stdinIsTTY) {
    return PROJECT_METADATA.find((m) => m.name === "default")!;
  }

  const selected = await select({
    message: "Select a project to scaffold:",
    options: [
      {
        value: "_separator",
        label: "────── Starter Templates ──────",
        disabled: true,
      },
      ...PROJECT_METADATA.filter((m) => m.category === "template").map((m) => ({
        value: m.name,
        label: m.label,
        ...(m.description ? { hint: m.description } : {}),
      })),
      {
        value: "_separator",
        label: "────── Feature Examples ──────",
        disabled: true,
      },
      ...PROJECT_METADATA.filter((m) => m.category === "example").map((m) => ({
        value: m.name,
        label: m.label,
        ...(m.description ? { hint: m.description } : {}),
      })),
    ],
  });

  if (isCancel(selected)) {
    return null;
  }

  const meta = PROJECT_METADATA.find((m) => m.name === selected);
  if (!meta) {
    logger.error(`Unknown selection: ${String(selected)}`);
    process.exit(1);
  }
  return meta;
}

const PLAYGROUND_PRESET_BASE_URL =
  "https://www.assistant-ui.com/playground/init";

/**
 * The registry URL for a preset name or URL. A URL must use https (http only
 * on localhost) and carry no credentials, because shadcn writes what it serves
 * into the project.
 */
export function resolvePresetUrl(preset: string): string {
  if (!/^[a-z][a-z0-9+.-]*:/i.test(preset)) {
    return `${PLAYGROUND_PRESET_BASE_URL}?preset=${encodeURIComponent(preset)}`;
  }
  let url: URL;
  try {
    url = new URL(preset);
  } catch {
    throw new Error(`--preset "${preset}" is not a valid URL.`);
  }
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && isLoopbackHostname(url.hostname))
  ) {
    throw new Error("--preset URLs must use https (http only on localhost).");
  }
  if (url.username || url.password) {
    throw new Error("--preset URLs must not contain credentials.");
  }
  return preset;
}

export interface ScaffoldSelectorOptions {
  template?: string;
  example?: string;
  preset?: string;
  native?: boolean;
  ink?: boolean;
}

export interface ResolvedScaffoldSelector {
  template?: string;
  example?: string;
  preset?: string;
}

const scaffoldSelectorHelp =
  "Choose one scaffold selector: --template <name>, --example <name>, --native, or --ink. --preset <name-or-url> can be used with --template or by itself.";

function getPresetConflict(opts: ScaffoldSelectorOptions): string | undefined {
  if (opts.example !== undefined) return "--example";
  if (opts.native) return "--native";
  if (opts.ink) return "--ink";
  return undefined;
}

export function resolveScaffoldSelector(
  opts: ScaffoldSelectorOptions,
): ResolvedScaffoldSelector {
  const hasPreset = opts.preset !== undefined;
  const presetConflict = getPresetConflict(opts);
  const selectors = [
    opts.template !== undefined ? "--template" : undefined,
    opts.example !== undefined ? "--example" : undefined,
    opts.native ? "--native" : undefined,
    opts.ink ? "--ink" : undefined,
  ].filter((selector): selector is string => selector !== undefined);

  if (selectors.length > 1) {
    throw new Error(
      `Only one scaffold selector can be provided (${selectors.join(", ")}). ${scaffoldSelectorHelp}`,
    );
  }

  if (hasPreset && presetConflict) {
    throw new Error(
      `Cannot use --preset with ${presetConflict}. ${scaffoldSelectorHelp}`,
    );
  }

  // Check the preset before anything is scaffolded; it is applied last.
  if (opts.preset !== undefined) resolvePresetUrl(opts.preset);

  if (opts.native) return { example: "with-expo" };
  if (opts.ink) return { example: "with-react-ink" };

  if (opts.preset !== undefined && opts.template === undefined) {
    return { template: "default", preset: opts.preset };
  }

  return {
    ...(opts.template !== undefined && { template: opts.template }),
    ...(opts.example !== undefined && { example: opts.example }),
    ...(hasPreset && { preset: opts.preset }),
  };
}
