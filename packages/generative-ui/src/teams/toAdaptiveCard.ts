import {
  CHILDREN_CAP,
  MAX_TRAVERSAL_DEPTH,
  boundSpec,
  clampReasonDetail,
} from "../convert/boundSpec";
import { readReserved } from "../constants";
import { copyBounded } from "../convert/copyBounded";
import { isElement } from "../convert/isElement";
import { takeRun } from "../convert/takeRun";
import {
  normalizeSpec,
  type NormalizedUIElement,
  type NormalizedUINode,
} from "../ir";
import {
  classifyTemporal,
  splitTemporalMinutes,
  temporalOffsetLabel,
} from "../temporal";
import {
  factTrend,
  formatFactDelta,
  formatValue,
} from "../vocabulary/formatValue";
import {
  linkHost,
  linkHref,
  mapPlaces,
  placeHref,
  sequenceItems,
  tabLabels,
} from "../vocabulary/structureValues";
import {
  CHOICE_OPTION_CAP,
  INPUT_ID_CAP,
  PAYLOAD_SOFT_CAP,
  PRIMARY_ACTION_CAP,
  TABLE_COLUMN_CAP,
  TABLE_ROW_CAP,
  buildCard,
  buildSubmitAction,
  utf8ByteLength,
} from "./constants";
import { encodeTemporalInputId } from "./temporalId";
import type {
  AdaptiveCardResult,
  TeamsActionSet,
  TeamsAdaptiveCard,
  TeamsCardElement,
  TeamsColumn,
  TeamsContainer,
  TeamsContainerStyle,
  TeamsConversionWarning,
  TeamsFact,
  TeamsInputChoice,
  TeamsSubmitAction,
  TeamsTable,
  TeamsTableColumnDefinition,
  TeamsTableRow,
  TeamsTextBlock,
  TeamsTextSize,
  ToAdaptiveCardOptions,
} from "./types";

/** Shared mutable conversion state threaded through one top-level conversion. */
export interface ConversionContext {
  readonly warnings: TeamsConversionWarning[];
  usedInputIds: Set<string>;
  /** The suffix the next rename of an id that is already on the card starts from. */
  nextInputIdSuffix: Map<string, number>;
}

const DIAGRAM_SOURCE_CAP = 3000;
const DIAGRAM_LINE_CAP = 200;

// A cap counts UTF-16 code units, so it can land between the two halves of a surrogate pair; cutting there leaves a lone surrogate that renders as U+FFFD.
const sliceAtCodePoint = (value: string, cap: number): string => {
  const last = value.charCodeAt(cap - 1);
  const next = value.charCodeAt(cap);
  return value.slice(
    0,
    last >= 0xd800 && last <= 0xdbff && next >= 0xdc00 && next <= 0xdfff
      ? cap - 1
      : cap,
  );
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asString = (value: unknown): string =>
  typeof value === "string" ? value : "";

const asTextValue = (value: unknown): string =>
  typeof value === "number" && Number.isFinite(value)
    ? String(value)
    : asString(value);

const asFiniteNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const SUBTLE_COLORS = new Set([
  "secondary",
  "alpha-70",
  "white",
  "white-70",
  "white-50",
]);
const isSubtleColor = (color: unknown): boolean =>
  typeof color === "string" && SUBTLE_COLORS.has(color);

const BOLDER_WEIGHTS = new Set(["medium", "semibold", "bold"]);
const isBolderWeight = (weight: unknown): boolean =>
  typeof weight === "string" && BOLDER_WEIGHTS.has(weight);

const TEXT_SIZE_MAP: Record<string, TeamsTextSize> = {
  sm: "small",
  lg: "medium",
  xl: "large",
  "2xl": "extraLarge",
  "3xl": "extraLarge",
};

const warn = (
  context: ConversionContext,
  code: TeamsConversionWarning["code"],
  component: string,
  detail: string,
) => {
  context.warnings.push({ code, component, detail });
};

/**
 * The `aui` key is reserved for the submit envelope (see
 * {@link buildSubmitData} and `decodeSubmitData`): Adaptive Cards merge
 * every input's current value into the same submit object keyed by its
 * `id`, so an input id of `aui` would clobber the envelope. Renamed to an
 * unused id derived from `aui_` instead of being emitted as-is.
 */
const RESERVED_INPUT_ID = "aui";

function reservedSafeId(
  name: string,
  component: string,
  context: ConversionContext,
): string {
  if (name.length > INPUT_ID_CAP) {
    warn(
      context,
      "clamped",
      component,
      `the input id was clamped to ${INPUT_ID_CAP} characters.`,
    );
  }
  const id = name.slice(0, INPUT_ID_CAP);
  const reserved = id === RESERVED_INPUT_ID;
  const temporalReserved = /^_*aui:datetime:/.test(id);
  const base = reserved
    ? `${RESERVED_INPUT_ID}_`
    : temporalReserved
      ? `_${id}`
      : id;
  let candidate = base;
  if (context.usedInputIds.has(candidate)) {
    // Every suffix below the stored one is already on the card, so the search continues from it.
    let n = context.nextInputIdSuffix.get(base) ?? 2;
    do {
      candidate = `${base}_${n}`;
      n += 1;
    } while (context.usedInputIds.has(candidate));
    context.nextInputIdSuffix.set(base, n);
  }
  if (reserved) {
    warn(
      context,
      "fallback",
      component,
      `the input id "${RESERVED_INPUT_ID}" collides with the submit envelope's reserved key and was renamed to "${candidate}".`,
    );
  } else if (temporalReserved) {
    warn(
      context,
      "fallback",
      component,
      `the input id "${id}" collides with the reserved datetime namespace and was renamed to "${candidate}".`,
    );
  } else if (candidate !== base) {
    warn(
      context,
      "fallback",
      component,
      `the input id "${base}" was already used on this card and was renamed to "${candidate}".`,
    );
  }
  context.usedInputIds.add(candidate);
  return candidate;
}

/**
 * The shared bounded-iteration primitive: copies `value` to `cap` entries
 * without ever reading past that many indices, so a hostile array (sparse or
 * proxied with a fabricated `length`) cannot stall the event loop.
 */
const clampArray = (
  value: unknown,
  cap: number,
): { readonly items: unknown[]; readonly truncated: boolean } => {
  if (!Array.isArray(value)) return { items: [], truncated: false };
  return copyBounded(value, cap);
};

const normalizedList = (
  node: NormalizedUINode | undefined,
): NormalizedUINode[] => {
  if (node === undefined || node === null) return [];
  if (!Array.isArray(node)) return [node];
  return node.flatMap((child) => normalizedList(child));
};

// Teams reads a TextBlock (and a fact) as markdown, so model text such as `[text](url)` would become a link whose label need not match its target; a zero-width space between `]` and `(` keeps it plain text.
const unlinked = (text: string): string =>
  text.replaceAll("](", `]${String.fromCharCode(0x200b)}(`);

type TextBlockExtra = Partial<Omit<TeamsTextBlock, "type" | "text" | "wrap">>;

/** A TextBlock for markdown the converter built itself, or the Markdown component's own value. */
function markdownBlock(text: string, extra?: TextBlockExtra): TeamsTextBlock {
  return { type: "TextBlock", text, wrap: true, ...extra };
}

/** A TextBlock for plain model text: markdown links are kept as literal text. */
function textBlock(text: string, extra?: TextBlockExtra): TeamsTextBlock {
  return markdownBlock(unlinked(text), extra);
}

const escapeLinkText = (text: string): string =>
  text.replace(/[\\[\]]/g, "\\$&");

const markdownHref = (href: string): string =>
  href.replace(
    /[()\s]/g,
    (char) =>
      `%${char.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase()}`,
  );

function applyPending(
  element: TeamsCardElement,
  separator: boolean,
  spacing: boolean,
): TeamsCardElement {
  if (!separator && !spacing) return element;
  return {
    ...element,
    ...(separator ? { separator: true as const } : {}),
    ...(spacing ? { spacing: "large" as const } : {}),
  };
}

const toChoice = (option: unknown): TeamsInputChoice | undefined => {
  if (!isRecord(option) || typeof option["value"] !== "string") {
    return undefined;
  }
  const label = asString(option["label"]);
  const description = asString(option["description"]);
  return {
    title: description
      ? [label, description].filter(Boolean).join(": ")
      : label,
    value: option["value"],
  };
};

const choicesFrom = (
  optionsProp: unknown,
  component: string,
  context: ConversionContext,
): TeamsInputChoice[] => {
  const { items, truncated } = clampArray(optionsProp, CHOICE_OPTION_CAP);
  if (truncated) {
    warn(
      context,
      "clamped",
      component,
      `options were clamped to ${CHOICE_OPTION_CAP} entries.`,
    );
  }
  const choices: TeamsInputChoice[] = [];
  for (const item of items) {
    const choice = toChoice(item);
    if (choice !== undefined) choices.push(choice);
  }
  const dropped = items.length - choices.length;
  if (dropped > 0) {
    warn(
      context,
      "dropped",
      component,
      `${dropped} ${dropped === 1 ? "option was" : "options were"} dropped for want of a string value.`,
    );
  }
  return choices;
};

function convertFacts(facts: readonly NormalizedUIElement[]): TeamsCardElement {
  const set: TeamsFact[] = facts.map((fact) => {
    const value = asTextValue(fact.props["value"]);
    const delta = fact.props["delta"];
    const deltaText =
      typeof delta === "string"
        ? formatFactDelta(delta, factTrend(delta, fact.props["trend"]))
        : undefined;
    return {
      title: unlinked(asTextValue(fact.props["label"])),
      value: unlinked(
        deltaText === undefined ? value : `${value} (${deltaText})`,
      ),
    };
  });
  return { type: "FactSet", facts: set };
}

// Action.Submit has no visual style concept, so a Button's `buttonStyle`
// (positive/destructive or otherwise) has nothing to map onto and is dropped.
function convertButtons(
  buttons: readonly NormalizedUIElement[],
  context: ConversionContext,
): TeamsActionSet {
  if (buttons.length > PRIMARY_ACTION_CAP) {
    warn(
      context,
      "fallback",
      "Button",
      `actions beyond ${PRIMARY_ACTION_CAP} were set to secondary mode.`,
    );
  }
  const actions = buttons.map((button, index) =>
    buildSubmitAction(
      asTextValue(button.props["label"]),
      button.action,
      index >= PRIMARY_ACTION_CAP ? "secondary" : undefined,
    ),
  );
  return { type: "ActionSet", actions };
}

function withCompanionSubmit(
  element: NormalizedUIElement,
  input: TeamsCardElement,
  context: ConversionContext,
): TeamsCardElement[] {
  if (element.action === undefined) return [input];
  warn(
    context,
    "fallback",
    element.type,
    "Teams inputs cannot dispatch on change; a companion submit action was appended.",
  );
  return [
    input,
    {
      type: "ActionSet",
      actions: [buildSubmitAction("Submit", element.action)],
    },
  ];
}

function cardFooterActionSet(
  element: NormalizedUIElement,
): TeamsActionSet | undefined {
  const { confirm, cancel } = element.props;
  const formAction =
    element.props["asForm"] === true ? element.action : undefined;
  const actions: TeamsSubmitAction[] = [];
  if (isRecord(confirm)) {
    actions.push(
      buildSubmitAction(
        asTextValue(confirm["label"]),
        readReserved(confirm, "action") ?? formAction,
      ),
    );
  } else if (formAction !== undefined) {
    actions.push(buildSubmitAction("Submit", formAction));
  }
  if (isRecord(cancel)) {
    actions.push(
      buildSubmitAction(
        asTextValue(cancel["label"]),
        readReserved(cancel, "action"),
      ),
    );
  }
  return actions.length > 0 ? { type: "ActionSet", actions } : undefined;
}

const ALERT_STYLE_MAP: Record<string, TeamsContainerStyle> = {
  info: "accent",
  success: "good",
  warning: "warning",
  danger: "attention",
};

function convertTable(
  props: Readonly<Record<string, unknown>>,
  context: ConversionContext,
): TeamsTable {
  const { items: rawColumns, truncated: columnsTruncated } = clampArray(
    props["columns"],
    TABLE_COLUMN_CAP,
  );
  const { items: rawRows, truncated: rowsTruncated } = clampArray(
    props["rows"],
    TABLE_ROW_CAP,
  );
  if (columnsTruncated) {
    warn(
      context,
      "clamped",
      "Table",
      `columns were clamped to ${TABLE_COLUMN_CAP} entries.`,
    );
  }
  if (rowsTruncated) {
    warn(
      context,
      "clamped",
      "Table",
      `rows were clamped to ${TABLE_ROW_CAP} entries.`,
    );
  }

  const unlabeled = rawColumns.filter(
    (column) => !isRecord(column) || typeof column["label"] !== "string",
  ).length;
  if (unlabeled > 0) {
    warn(
      context,
      "dropped",
      "Table",
      `${unlabeled} column ${unlabeled === 1 ? "header was" : "headers were"} left blank for want of a string label.`,
    );
  }
  const hasColumns = rawColumns.length > 0;
  const columns: TeamsTableColumnDefinition[] = rawColumns.map(() => ({
    width: 1 as const,
  }));
  const headerRow: TeamsTableRow | undefined = hasColumns
    ? {
        type: "TableRow",
        cells: rawColumns.map((column) => ({
          type: "TableCell" as const,
          items: [textBlock(isRecord(column) ? asString(column["label"]) : "")],
        })),
      }
    : undefined;
  const dataRows: TeamsTableRow[] = rawRows.map((row) => ({
    type: "TableRow",
    cells: (Array.isArray(row)
      ? copyBounded(row, TABLE_COLUMN_CAP).items
      : []
    ).map((cell, index) => ({
      type: "TableCell" as const,
      items: [
        textBlock(
          formatValue(
            cell,
            isRecord(rawColumns[index])
              ? rawColumns[index]["format"]
              : undefined,
          ),
        ),
      ],
    })),
  }));

  return {
    type: "Table",
    firstRowAsHeaders: hasColumns,
    columns,
    rows: headerRow !== undefined ? [headerRow, ...dataRows] : dataRows,
  };
}

function convertListViewItem(
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): TeamsContainer {
  const items = convertSequence(element.children, context, depth + 1);
  const selectAction = isRecord(element.action)
    ? buildSubmitAction("Open", element.action)
    : undefined;
  return {
    type: "Container",
    items,
    ...(selectAction !== undefined ? { selectAction } : {}),
  };
}

/**
 * Converts a child whose output is thrown away, and reports whether anything
 * was lost with it. A scratch context keeps the ids it claims out of the card,
 * where they would rename a control that survives; only its `dropped` warnings
 * are forwarded, because those describe the tree the caller wrote, while a
 * clamp or a rename would describe content never delivered. Nothing reads the
 * ids it hands out, so it begins empty rather than with a copy of the card's.
 */
export const discardedChild = (
  child: NormalizedUINode,
  context: ConversionContext,
  depth: number,
): boolean => {
  const scratch: ConversionContext = {
    ...context,
    warnings: [],
    usedInputIds: new Set(),
    nextInputIdSuffix: new Map(),
  };
  const produced = convertSequence(child, scratch, depth).length > 0;
  const lost = scratch.warnings.filter((warning) => warning.code === "dropped");
  context.warnings.push(...lost);
  return produced || lost.length > 0;
};

export function convertElement(
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): TeamsCardElement[] {
  const { props } = element;
  switch (element.type) {
    case "Header":
      return [
        textBlock(asTextValue(props["text"]), {
          size: "large",
          weight: "bolder",
          style: "heading",
        }),
      ];
    case "Text": {
      const mappedSize =
        typeof props["size"] === "string" &&
        Object.hasOwn(TEXT_SIZE_MAP, props["size"])
          ? TEXT_SIZE_MAP[props["size"]]
          : undefined;
      return [
        textBlock(asTextValue(props["value"]), {
          ...(mappedSize !== undefined ? { size: mappedSize } : {}),
          ...(isBolderWeight(props["weight"]) ? { weight: "bolder" } : {}),
          ...(isSubtleColor(props["color"]) ? { isSubtle: true } : {}),
        }),
      ];
    }
    case "Caption":
      return [
        textBlock(asTextValue(props["value"]), {
          size: "small",
          isSubtle: true,
        }),
      ];
    case "Badge":
      return [
        textBlock(asTextValue(props["value"]), {
          size: "small",
          isSubtle: true,
        }),
      ];
    case "Markdown":
      // Teams renders a strict subset of markdown (no headings, tables, images,
      // preformatted blocks, or blockquotes); unsupported syntax renders literally.
      return [markdownBlock(asString(props["value"]))];
    case "Fact":
      return [convertFacts([element])];
    case "Image": {
      const size = props["size"];
      let mappedSize: "small" | "medium" | "large" | undefined;
      if (size === "sm") mappedSize = "small";
      else if (size === "md") mappedSize = "medium";
      else if (size === "lg") mappedSize = "large";
      else if (typeof size === "number") {
        warn(context, "dropped", "Image", "A numeric size was dropped.");
      }
      return [
        {
          type: "Image",
          url: asString(props["src"]),
          altText: asString(props["alt"]),
          ...(mappedSize !== undefined ? { size: mappedSize } : {}),
        },
      ];
    }
    case "Divider":
    case "Spacer":
    case "Icon":
      return [];
    case "Button":
      return [convertButtons([element], context)];
    case "Select": {
      const name = asString(props["name"]);
      const placeholder = asTextValue(props["placeholder"]);
      const label = asString(props["label"]);
      const defaultValue = props["defaultValue"];
      const input: TeamsCardElement = {
        type: "Input.ChoiceSet",
        ...(props["required"] === true ? { isRequired: true } : {}),
        id: reservedSafeId(name || "select", "Select", context),
        style: "compact",
        choices: choicesFrom(props["options"], "Select", context),
        ...(typeof defaultValue === "string" && defaultValue
          ? { value: defaultValue }
          : {}),
        ...(placeholder ? { placeholder } : {}),
        ...(label ? { label } : {}),
      };
      return withCompanionSubmit(element, input, context);
    }
    case "RadioGroup": {
      const name = asString(props["name"]);
      const label = asString(props["label"]);
      const defaultValue = props["defaultValue"];
      const input: TeamsCardElement = {
        type: "Input.ChoiceSet",
        ...(props["required"] === true ? { isRequired: true } : {}),
        id: reservedSafeId(name || "radiogroup", "RadioGroup", context),
        style: "expanded",
        choices: choicesFrom(props["options"], "RadioGroup", context),
        ...(typeof defaultValue === "string" && defaultValue
          ? { value: defaultValue }
          : {}),
        ...(label ? { label } : {}),
      };
      return withCompanionSubmit(element, input, context);
    }
    case "CheckboxGroup": {
      const name = asString(props["name"]);
      const label = asString(props["label"]);
      const checked = Array.isArray(props["defaultValue"])
        ? props["defaultValue"].filter(
            (value): value is string =>
              typeof value === "string" && value !== "",
          )
        : [];
      const input: TeamsCardElement = {
        type: "Input.ChoiceSet",
        ...(props["required"] === true ? { isRequired: true } : {}),
        id: reservedSafeId(name || "checkboxgroup", "CheckboxGroup", context),
        style: "expanded",
        isMultiSelect: true,
        choices: choicesFrom(props["options"], "CheckboxGroup", context),
        ...(checked.length > 0 ? { value: checked.join(",") } : {}),
        ...(label ? { label } : {}),
      };
      return withCompanionSubmit(element, input, context);
    }
    case "Checkbox": {
      const name = asString(props["name"]);
      const label = asTextValue(props["label"]);
      const input: TeamsCardElement = {
        type: "Input.Toggle",
        ...(props["required"] === true ? { isRequired: true } : {}),
        id: reservedSafeId(name || label || "checkbox", "Checkbox", context),
        title: label,
        value: props["defaultChecked"] === true ? "true" : "false",
        valueOn: "true",
        valueOff: "false",
      };
      return withCompanionSubmit(element, input, context);
    }
    case "Slider": {
      const name = asString(props["name"]);
      const label = asString(props["label"]);
      const min = asFiniteNumber(props["min"]);
      const max = asFiniteNumber(props["max"]);
      const defaultValue = asFiniteNumber(props["defaultValue"]);
      const input = {
        type: "Input.Number",
        id: reservedSafeId(name || "slider", "Slider", context),
        ...(label ? { label } : {}),
        ...(min !== undefined ? { min } : {}),
        ...(max !== undefined ? { max } : {}),
        ...(defaultValue !== undefined ? { value: defaultValue } : {}),
      } as unknown as TeamsCardElement;
      return withCompanionSubmit(element, input, context);
    }
    case "Input": {
      const maxLength = props["maxLength"];
      const textual = props["inputType"] !== "number";
      const maxLengthValid =
        typeof maxLength === "number" &&
        Number.isInteger(maxLength) &&
        maxLength > 0;
      if (
        textual &&
        props["minLength"] !== undefined &&
        props["minLength"] !== 0
      )
        warn(
          context,
          "dropped",
          "Input",
          "minLength cannot be enforced by Teams text inputs.",
        );
      if (maxLength !== undefined && textual && !maxLengthValid)
        warn(
          context,
          "dropped",
          "Input",
          "maxLength must be a positive integer for Teams text inputs.",
        );
      if (props["min"] !== undefined || props["max"] !== undefined)
        warn(
          context,
          "dropped",
          "Input",
          "Numeric min and max cannot be enforced by Teams text inputs.",
        );
      const name = asString(props["name"]);
      const label = asString(props["label"]);
      const placeholder = asString(props["placeholder"]);
      const defaultValue = props["defaultValue"];
      const input: TeamsCardElement = {
        type: "Input.Text",
        ...(props["required"] === true ? { isRequired: true } : {}),
        ...(textual && maxLengthValid ? { maxLength } : {}),
        id: reservedSafeId(name || "input", "Input", context),
        ...(props["inputType"] === "password" ? { style: "password" } : {}),
        ...(label ? { label } : {}),
        ...(placeholder ? { placeholder } : {}),
        ...(typeof defaultValue === "string" && defaultValue
          ? { value: defaultValue }
          : {}),
        ...(props["multiline"] === true &&
        (props["inputType"] === undefined || props["inputType"] === "text")
          ? { isMultiline: true }
          : {}),
      };
      return withCompanionSubmit(element, input, context);
    }
    case "DatePicker": {
      const name = asString(props["name"]);
      const label = asString(props["label"]);
      const mode = props["inputType"];
      if (mode === "time") {
        const id = reservedSafeId(name || "datepicker", "DatePicker", context);
        const rawValue = asString(props["value"]);
        const parts = splitTemporalMinutes(rawValue);
        if (
          classifyTemporal(rawValue).kind === "time" &&
          parts?.droppedPrecision
        ) {
          warn(
            context,
            "dropped",
            "DatePicker",
            "Nonzero seconds were dropped from the time value.",
          );
        }
        const value = parts?.time;
        const rawMin = asString(props["min"]);
        const minParts = splitTemporalMinutes(rawMin);
        let min = minParts?.time;
        if (
          classifyTemporal(rawMin).kind === "time" &&
          minParts?.droppedPrecision
        ) {
          const minuteOfDay =
            Number(minParts.time.slice(0, 2)) * 60 +
            Number(minParts.time.slice(3, 5)) +
            1;
          if (minuteOfDay === 24 * 60) {
            min = undefined;
            warn(
              context,
              "dropped",
              "DatePicker",
              "The time minimum rounds past 23:59 and was dropped.",
            );
          } else {
            min = `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`;
          }
        }
        const rawMax = asString(props["max"]);
        const maxParts = splitTemporalMinutes(rawMax);
        const max = maxParts?.time;
        if (
          classifyTemporal(rawMax).kind === "time" &&
          maxParts?.droppedPrecision
        ) {
          warn(
            context,
            "dropped",
            "DatePicker",
            rawMax.slice(6, 8) === "00"
              ? "Nonzero fractional seconds were dropped from the time maximum."
              : /\.\d*[1-9]/.test(rawMax)
                ? "Nonzero seconds and fractional seconds were dropped from the time maximum."
                : "Nonzero seconds were dropped from the time maximum.",
          );
        }
        const input: TeamsCardElement = {
          type: "Input.Time",
          ...(props["required"] === true ? { isRequired: true } : {}),
          id,
          ...(label ? { label } : {}),
          ...(classifyTemporal(rawValue).kind === "time" && value !== undefined
            ? { value }
            : {}),
          ...(classifyTemporal(rawMin).kind === "time" && min !== undefined
            ? { min }
            : {}),
          ...(classifyTemporal(rawMax).kind === "time" && max !== undefined
            ? { max }
            : {}),
        };
        return withCompanionSubmit(element, input, context);
      }
      if (mode === "datetime") {
        const rawValue = asString(props["value"]);
        const temporal = classifyTemporal(rawValue);
        const fieldId = reservedSafeId(
          name || "datepicker",
          "DatePicker",
          context,
        );
        const dateId = encodeTemporalInputId({ fieldId, role: "date" });
        const timeId = encodeTemporalInputId({
          fieldId,
          role: "time",
          ...(temporal.kind === "instant" ? { previousValue: rawValue } : {}),
        });
        const parts = splitTemporalMinutes(rawValue);
        if (temporal.kind === "floating" && parts?.droppedPrecision) {
          warn(
            context,
            "dropped",
            "DatePicker",
            "Nonzero seconds were dropped from the datetime value.",
          );
        }
        const offsetLabel = temporalOffsetLabel(rawValue);
        const boundDate = (raw: unknown) => {
          const value = asString(raw);
          return classifyTemporal(value).kind === "date"
            ? value
            : splitTemporalMinutes(
                value,
                temporal.kind === "instant" ? temporal.offset : undefined,
              )?.date;
        };
        const min = boundDate(props["min"]);
        const max = boundDate(props["max"]);
        const dateInput: TeamsCardElement = {
          type: "Input.Date",
          ...(props["required"] === true ? { isRequired: true } : {}),
          id: dateId,
          ...(label ? { label } : {}),
          ...(parts?.date !== undefined ? { value: parts.date } : {}),
          ...(min !== undefined ? { min } : {}),
          ...(max !== undefined ? { max } : {}),
        };
        const timeInput: TeamsCardElement = {
          type: "Input.Time",
          ...(props["required"] === true ? { isRequired: true } : {}),
          id: timeId,
          ...(label || offsetLabel
            ? {
                label: `${label ? `${label} time` : "Time"}${offsetLabel ? ` (${offsetLabel})` : ""}`,
              }
            : {}),
          ...(parts?.time !== undefined ? { value: parts.time } : {}),
        };
        if (element.action === undefined) return [dateInput, timeInput];
        const [input, submit] = withCompanionSubmit(
          element,
          timeInput,
          context,
        );
        return [dateInput, input!, submit!];
      }
      if (mode !== undefined && mode !== "date") {
        warn(
          context,
          "dropped",
          "DatePicker",
          "Unsupported inputType was dropped; the picker was rendered as a date input.",
        );
      }
      const rawValue = props["value"];
      const value =
        typeof rawValue === "string" && DATE_PATTERN.test(rawValue)
          ? rawValue
          : undefined;
      const rawMin = props["min"];
      const min =
        typeof rawMin === "string" && DATE_PATTERN.test(rawMin)
          ? rawMin
          : undefined;
      const rawMax = props["max"];
      const max =
        typeof rawMax === "string" && DATE_PATTERN.test(rawMax)
          ? rawMax
          : undefined;
      const input: TeamsCardElement = {
        type: "Input.Date",
        ...(props["required"] === true ? { isRequired: true } : {}),
        id: reservedSafeId(name || "datepicker", "DatePicker", context),
        ...(label ? { label } : {}),
        ...(value !== undefined ? { value } : {}),
        ...(min !== undefined ? { min } : {}),
        ...(max !== undefined ? { max } : {}),
      };
      return withCompanionSubmit(element, input, context);
    }
    case "Form":
      return [
        ...convertSequence(element.children, context, depth + 1),
        {
          type: "ActionSet",
          actions: [buildSubmitAction("Submit", element.action)],
        },
      ];
    case "Card": {
      const titleText = asTextValue(props["title"]);
      const items: TeamsCardElement[] = [];
      if (titleText) {
        items.push(
          textBlock(titleText, {
            size: "large",
            weight: "bolder",
            style: "heading",
          }),
        );
      }
      items.push(...convertSequence(element.children, context, depth + 1));
      const container: TeamsContainer = {
        type: "Container",
        style: "default",
        items,
      };
      const actionSet = cardFooterActionSet(element);
      return actionSet !== undefined ? [container, actionSet] : [container];
    }
    case "Col":
    case "Box":
      return [
        {
          type: "Container",
          items: convertSequence(element.children, context, depth + 1),
        },
      ];
    case "Row": {
      const children = normalizedList(element.children);
      if (children.length > 3) {
        warn(context, "advisory", "Row", "Teams recommends at most 3 columns.");
      }
      const columns: TeamsColumn[] = children.map((child) => ({
        type: "Column",
        width: "auto",
        items: convertSequence(child, context, depth + 1),
      }));
      return [{ type: "ColumnSet", columns }];
    }
    case "ListView": {
      const containers: TeamsContainer[] = [];
      let discarded = 0;
      for (const child of normalizedList(element.children)) {
        if (isElement(child) && child.type === "ListViewItem") {
          containers.push(convertListViewItem(child, context, depth + 1));
          continue;
        }
        if (discardedChild(child, context, depth + 1)) discarded += 1;
      }
      if (discarded > 0) {
        warn(
          context,
          "dropped",
          "ListView",
          `${discarded} non-item ${discarded === 1 ? "child was" : "children were"} dropped.`,
        );
      }
      return containers.map((container, index) =>
        index > 0 ? { ...container, separator: true } : container,
      );
    }
    case "ListViewItem":
      return [convertListViewItem(element, context, depth)];
    case "Tabs": {
      const panels = normalizedList(element.children);
      const { items: given, truncated } = clampArray(
        props["tabs"],
        CHILDREN_CAP,
      );
      if (truncated)
        warn(
          context,
          "clamped",
          "Tabs",
          `tabs were clamped to ${CHILDREN_CAP} entries.`,
        );
      const labels = tabLabels(given, panels.length);
      return labels.flatMap((label, index) => [
        textBlock(label, { weight: "bolder" }),
        ...(panels[index] !== undefined
          ? convertSequence(panels[index], context, depth + 1)
          : []),
      ]);
    }
    case "Steps": {
      const { items: raw, truncated } = clampArray(
        props["steps"],
        CHILDREN_CAP,
      );
      if (truncated)
        warn(
          context,
          "clamped",
          "Steps",
          `steps were clamped to ${CHILDREN_CAP} entries.`,
        );
      const steps = sequenceItems(raw);
      const dropped = raw.length - steps.length;
      if (dropped > 0)
        warn(
          context,
          "dropped",
          "Steps",
          `${dropped} malformed ${dropped === 1 ? "entry was" : "entries were"} dropped.`,
        );
      return steps.flatMap((step, index) => [
        textBlock(`${index + 1}. ${step.title}`, {
          weight: "bolder",
        }),
        ...(step.detail !== undefined
          ? [textBlock(step.detail, { isSubtle: true })]
          : []),
      ]);
    }
    case "Timeline": {
      const { items: raw, truncated } = clampArray(
        props["items"],
        CHILDREN_CAP,
      );
      if (truncated)
        warn(
          context,
          "clamped",
          "Timeline",
          `items were clamped to ${CHILDREN_CAP} entries.`,
        );
      const items = sequenceItems(raw);
      const dropped = raw.length - items.length;
      if (dropped > 0)
        warn(
          context,
          "dropped",
          "Timeline",
          `${dropped} malformed ${dropped === 1 ? "entry was" : "entries were"} dropped.`,
        );
      return items.map((item) => ({
        type: "Container" as const,
        items: [
          ...(item.time !== undefined
            ? [
                textBlock(item.time, {
                  size: "small",
                  isSubtle: true,
                }),
              ]
            : []),
          textBlock(item.title, { weight: "bolder" }),
          ...(item.detail !== undefined ? [textBlock(item.detail)] : []),
        ],
      }));
    }
    case "Citation": {
      const href = linkHref(props["url"]);
      const sourceText = asTextValue(props["source"]);
      const source =
        sourceText ||
        (props["source"] === "" ? "" : href ? linkHost(href) : undefined);
      const title = asTextValue(props["title"]);
      const snippet = asTextValue(props["snippet"]);
      return [
        {
          type: "Container",
          items: [
            ...(source !== undefined
              ? [
                  textBlock(source, {
                    size: "small",
                    isSubtle: true,
                  }),
                ]
              : []),
            href
              ? markdownBlock(
                  `[${escapeLinkText(title)}](${markdownHref(href)})`,
                )
              : textBlock(title),
            ...(snippet !== "" || props["snippet"] === ""
              ? [textBlock(snippet, { isSubtle: true })]
              : []),
          ],
        },
      ];
    }
    case "Diagram": {
      const code = asString(props["code"]);
      if (code.length > DIAGRAM_SOURCE_CAP)
        warn(
          context,
          "clamped",
          "Diagram",
          `code was clamped to ${DIAGRAM_SOURCE_CAP} characters.`,
        );
      const lines = sliceAtCodePoint(code, DIAGRAM_SOURCE_CAP).split("\n");
      if (lines.length > DIAGRAM_LINE_CAP)
        warn(
          context,
          "clamped",
          "Diagram",
          `code was clamped to ${DIAGRAM_LINE_CAP} lines.`,
        );
      const title = asTextValue(props["title"]);
      const space = String.fromCharCode(0xa0);
      return [
        {
          type: "Container",
          // Teams breaks a TextBlock's line only inside a list and trims leading spaces, so each source line gets a block of its own and keeps its indent as non-breaking spaces.
          items: lines.slice(0, DIAGRAM_LINE_CAP).map((line, index) =>
            textBlock(
              line.replace(/^ +/, (indent) => space.repeat(indent.length)) ||
                space,
              {
                fontType: "Monospace",
                ...(index > 0 ? { spacing: "none" as const } : {}),
              },
            ),
          ),
        },
        ...(title ? [textBlock(title, { size: "small", isSubtle: true })] : []),
      ];
    }
    case "Map": {
      const { items: raw, truncated } = clampArray(
        props["places"],
        CHILDREN_CAP,
      );
      if (truncated)
        warn(
          context,
          "clamped",
          "Map",
          `places were clamped to ${CHILDREN_CAP} entries.`,
        );
      const places = mapPlaces(raw);
      const dropped = raw.length - places.length;
      if (dropped > 0)
        warn(
          context,
          "dropped",
          "Map",
          `${dropped} malformed ${dropped === 1 ? "entry was" : "entries were"} dropped.`,
        );
      return places.map((place) => {
        const href = placeHref(place);
        return {
          type: "Container",
          items: [
            markdownBlock(
              `[${escapeLinkText(place.label)}](${markdownHref(href)})`,
            ),
            ...(place.detail !== undefined ? [textBlock(place.detail)] : []),
          ],
        };
      });
    }
    case "Table":
      return [convertTable(props, context)];
    case "Alert": {
      const tone = props["tone"] ?? "info";
      const style =
        typeof tone === "string" && Object.hasOwn(ALERT_STYLE_MAP, tone)
          ? (ALERT_STYLE_MAP[tone] ?? "default")
          : "default";
      const titleText = asTextValue(props["title"]);
      const description = asTextValue(props["description"]);
      const items: TeamsCardElement[] = [];
      if (titleText) items.push(textBlock(titleText, { weight: "bolder" }));
      if (description) items.push(textBlock(description));
      return [{ type: "Container", style, items }];
    }
    case "Carousel": {
      warn(
        context,
        "fallback",
        "Carousel",
        "A carousel was rendered as sequential cards because it is not at the root.",
      );
      const cards: NormalizedUIElement[] = [];
      let droppedCards = 0;
      for (const child of normalizedList(element.children)) {
        if (isElement(child) && child.type === "Card") {
          cards.push(child);
          continue;
        }
        if (discardedChild(child, context, depth + 1)) droppedCards += 1;
      }
      if (droppedCards > 0) {
        warn(
          context,
          "dropped",
          "Carousel",
          `${droppedCards} non-card ${droppedCards === 1 ? "child was" : "children were"} dropped.`,
        );
      }
      return cards.flatMap((card) => convertElement(card, context, depth + 1));
    }
    case "Chart":
      warn(
        context,
        "dropped",
        "Chart",
        "Chart was replaced by a Teams omission note.",
      );
      return [
        textBlock("Chart omitted on Teams.", { isSubtle: true, size: "small" }),
      ];
    default:
      warn(
        context,
        "dropped",
        element.type,
        "Unknown component type was dropped.",
      );
      return [];
  }
}

/**
 * Walks a normalized sequence into card body elements. Nested arrays are
 * flattened into one flat sibling sequence first (via {@link normalizedList}),
 * so a `Divider`/`Fact`/`Button` run merges correctly even when the model
 * wrapped some of its siblings in their own array. Consecutive `Fact`
 * siblings merge into one FactSet and consecutive `Button` siblings merge
 * into one ActionSet; a `Divider`/`Spacer` emits nothing itself but sets
 * `separator`/`spacing` on the next emitted sibling (a trailing or orphan
 * one is dropped silently, since there is no sibling left to carry it).
 * `depth` advances by exactly one per element-nesting level: this call does
 * not itself add a level, since flattening a sibling array or converting a
 * sibling element is not a descent; only a container's own recursive
 * `convertSequence(children, depth + 1)` call is.
 */
export function convertSequence(
  node: NormalizedUINode | undefined,
  context: ConversionContext,
  depth: number,
): TeamsCardElement[] {
  if (node === undefined || node === null || depth > MAX_TRAVERSAL_DEPTH) {
    return [];
  }
  const nodes = normalizedList(node);
  const items: TeamsCardElement[] = [];
  let pendingSeparator = false;
  let pendingSpacing = false;

  const emit = (converted: TeamsCardElement[]) => {
    const [first, ...rest] = converted;
    if (first === undefined) return;
    items.push(applyPending(first, pendingSeparator, pendingSpacing), ...rest);
    pendingSeparator = false;
    pendingSpacing = false;
  };

  for (let index = 0; index < nodes.length;) {
    const current = nodes[index];
    if (current === undefined || current === null) {
      index += 1;
      continue;
    }
    if (isElement(current) && current.type === "Divider") {
      pendingSeparator = true;
      index += 1;
      continue;
    }
    if (isElement(current) && current.type === "Spacer") {
      pendingSpacing = true;
      index += 1;
      continue;
    }
    if (isElement(current) && current.type === "Fact") {
      const { run: facts, next } = takeRun(
        nodes,
        index,
        (candidate) => candidate.type === "Fact",
      );
      index = next;
      emit([convertFacts(facts)]);
      continue;
    }
    if (isElement(current) && current.type === "Button") {
      const { run: buttons, next } = takeRun(
        nodes,
        index,
        (candidate) => candidate.type === "Button",
      );
      index = next;
      emit([convertButtons(buttons, context)]);
      continue;
    }
    if (typeof current === "string" || typeof current === "number") {
      emit([textBlock(String(current))]);
    } else {
      emit(convertElement(current as NormalizedUIElement, context, depth));
    }
    index += 1;
  }
  return items;
}

/** Builds a full card (schema envelope plus body) from an already-normalized root, checking the soft payload budget. */
export function convertRootToCard(
  root: NormalizedUINode | readonly NormalizedUINode[],
  context: ConversionContext,
): TeamsAdaptiveCard {
  context.usedInputIds = new Set();
  context.nextInputIdSuffix = new Map();
  const body = convertSequence(root, context, 0);
  const card = buildCard(body);
  const size = utf8ByteLength(JSON.stringify(card));
  if (size > PAYLOAD_SOFT_CAP) {
    warn(
      context,
      "advisory",
      "Root",
      `the card is ${size} bytes, over the ${PAYLOAD_SOFT_CAP}-byte soft budget kept below Teams' 100 KB bot message limit.`,
    );
  }
  return card;
}

/**
 * Converts a generative-ui tree into a Microsoft Teams Adaptive Card and
 * non-fatal conversion warnings. Sizes, weights, and colors map to Adaptive
 * Card's semantic enums rather than raw values. An Input/Select/RadioGroup/
 * CheckboxGroup/Checkbox/Slider/DatePicker whose id would be the reserved
 * {@link RESERVED_INPUT_ID} is renamed with a warning (see `decodeSubmitData`).
 * Never throws: an unknown `$type` is skipped with a "dropped" warning, and a
 * malformed input resolves to an empty card plus a "dropped" warning instead
 * of throwing.
 */
export function toAdaptiveCard(
  node: unknown,
  _options?: ToAdaptiveCardOptions,
): AdaptiveCardResult {
  const context: ConversionContext = {
    warnings: [],
    usedInputIds: new Set(),
    nextInputIdSuffix: new Map(),
  };
  try {
    const bounded = boundSpec(node, (reason) =>
      warn(context, "clamped", "Root", clampReasonDetail(reason)),
    );
    const { root } = normalizeSpec(bounded as never);
    return {
      card: convertRootToCard(root, context),
      warnings: context.warnings,
    };
  } catch {
    return {
      card: buildCard([]),
      warnings: [
        {
          code: "dropped",
          component: "Root",
          detail: "Input could not be converted.",
        },
      ],
    };
  }
}
