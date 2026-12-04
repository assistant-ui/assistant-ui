import { INPUT_PRESETS, isPresetId, presetInput } from "../presets";
import {
  OPTION_ICONS,
  isOptionIcon,
  parseEntryPointOptions,
} from "../protocol";
import type { Checkout } from "../protocol";
import { flagText, splitList } from "./args";
import type { Parsed } from "./args";
import { fail } from "./output";

export const askSeed = (
  rest: readonly string[],
  flags: Parsed["flags"],
): Checkout.InputSeed & { stepId?: string } => {
  for (const flag of [
    "choices",
    "preset",
    "product",
    "only",
    "default",
    "step",
    "icons",
    "placeholder",
  ]) {
    if (flags.get(flag) === true) return fail(`--${flag} requires a value`);
  }

  const stepId = flagText(flags, "step");
  const optional = flags.has("optional");
  const fallback = flagText(flags, "default");
  if (flags.has("entry-points")) {
    if (
      [
        "preset",
        "product",
        "choices",
        "icons",
        "multiple",
        "single",
        "only",
        "placeholder",
      ].some((flag) => flags.has(flag))
    )
      return fail(
        "--entry-points cannot be combined with other input kinds, --multiple, --single or --only",
      );
    const json = flagText(flags, "entry-points");
    let value: unknown;
    try {
      value = JSON.parse(json ?? "");
    } catch {
      return fail("--entry-points needs a JSON array of options");
    }
    const options = parseEntryPointOptions(value);
    if (!options)
      return fail(
        "--entry-points needs 1–3 unique options with id, label, description and entryPoint {formFactor, placement, trigger, recommended?}; at most one is recommended",
      );
    if (
      fallback !== undefined &&
      !options.some((option) => option.id === fallback)
    )
      return fail(`no option "${fallback}" to default to`);
    const prompt =
      rest[0] ?? fail("usage: ask <prompt> --entry-points '<JSON array>'");
    if (prompt.trim() === "")
      return fail("an entry-point prompt cannot be empty");
    return {
      kind: "entry-point",
      prompt,
      options,
      ...(fallback !== undefined && { default: fallback }),
      optional,
      ...(stepId !== undefined && { stepId }),
    };
  }
  const preset = flagText(flags, "preset");
  if (preset !== undefined) {
    if (!isPresetId(preset)) {
      return fail(
        `unknown preset "${preset}"; use ${Object.keys(INPUT_PRESETS).join(" or ")}`,
      );
    }
    const only = splitList(flagText(flags, "only"));
    const found = splitList(flagText(flags, "choices"))?.map((entry) => {
      const [id = "", ...description] = entry.split("=");
      return description.length === 0
        ? { id }
        : { id, description: description.join("=") };
    });
    try {
      const seed = presetInput(preset, {
        ...(only !== undefined && { only }),
        ...(found !== undefined && { found }),
        ...(fallback !== undefined && { default: fallback }),
        optional,
        ...(stepId !== undefined && { stepId }),
      });
      return rest[0] === undefined ? seed : { ...seed, prompt: rest[0] };
    } catch (error) {
      return fail(error instanceof Error ? error.message : String(error));
    }
  }
  const prompt = rest[0] ?? fail("usage: ask <prompt>");
  const product = flagText(flags, "product");
  if (product !== undefined) {
    return {
      kind: "product",
      prompt,
      product,
      optional,
      ...(stepId !== undefined && { stepId }),
    };
  }
  const choices = splitList(flagText(flags, "choices"));
  if (choices !== undefined) {
    if (flags.has("single") && flags.has("multiple"))
      return fail("--single and --multiple exclude each other");
    const icons = new Map<string, string>();
    for (const entry of splitList(flagText(flags, "icons")) ?? []) {
      const [id = "", icon = ""] = entry.split("=", 2);
      if (!choices.includes(id))
        return fail(`no choice "${id}" to put an icon on`);
      if (!isOptionIcon(icon)) {
        return fail(
          `unknown icon "${icon}"; pick one of ${OPTION_ICONS.join(", ")}`,
        );
      }
      icons.set(id, icon);
    }
    const missing = choices.filter((id) => !icons.has(id));
    if (missing.length > 0) {
      return fail(
        `every option needs an icon; ${missing.map((id) => `"${id}"`).join(", ")} ${missing.length === 1 ? "has" : "have"} none. Pass --icons "${choices.map((id) => `${id}=<icon>`).join(",")}" with icons from: ${OPTION_ICONS.join(", ")}`,
      );
    }
    return {
      kind: "choice",
      prompt,
      options: choices.map((id) => ({ id, label: id, icon: icons.get(id)! })),
      ...(!flags.has("single") && { multiple: true }),
      ...(fallback !== undefined && { default: fallback }),
      optional,
      ...(stepId !== undefined && { stepId }),
    };
  }
  const placeholder = flagText(flags, "placeholder");
  return {
    prompt,
    ...(placeholder !== undefined && { placeholder }),
    optional,
    ...(stepId !== undefined && { stepId }),
  };
};
