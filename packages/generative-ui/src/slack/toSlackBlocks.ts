import {
  CHILDREN_CAP,
  MAX_TRAVERSAL_DEPTH,
  boundSpec,
  clampReasonDetail,
} from "../convert/boundSpec";
import { readReserved } from "../constants";
import { copyBounded } from "../convert/copyBounded";
import { isElement } from "../convert/isElement";
import { sliceAtCodePoint } from "../convert/sliceAtCodePoint";
import { takeRun } from "../convert/takeRun";
import { classifyTemporal, splitTemporalMinutes } from "../temporal";
import {
  normalizeSpec,
  type NormalizedUIElement,
  type NormalizedUINode,
} from "../ir";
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
  ACTION_ID_CAP,
  ACTIONS_ELEMENT_CAP,
  ALERT_FALLBACK_TITLE_MARKUP_LENGTH,
  ALERT_TEXT_CAP,
  BUTTON_VALUE_CAP,
  CARD_ACTIONS_CAP,
  CARD_BODY_CAP,
  CARD_SUBTEXT_CAP,
  CARD_TITLE_CAP,
  CAROUSEL_CARD_CAP,
  CAROUSEL_CARD_MIN,
  CHECKBOX_OPTION_CAP,
  CONTEXT_ELEMENT_CAP,
  CONTEXT_TEXT_CAP,
  DATA_TABLE_CHAR_BUDGET,
  DATA_TABLE_COLUMN_CAP,
  DATA_TABLE_ROW_CAP,
  FACT_FIELD_CAP,
  FACT_FIELD_TEXT_CAP,
  HEADER_TEXT_CAP,
  IMAGE_ALT_TEXT_CAP,
  IMAGE_URL_CAP,
  INPUT_LABEL_CAP,
  INTERACTIVE_TEXT_CAP,
  MARKDOWN_TEXT_BUDGET,
  MENTION_JOINER,
  MESSAGE_BLOCK_CAP,
  MODAL_BLOCK_CAP,
  OPTION_VALUE_CAP,
  PLACEHOLDER_TEXT_CAP,
  RADIO_OPTION_CAP,
  SECTION_TEXT_CAP,
  SELECT_OPTION_CAP,
  buildAlertBlock,
  buildAlertFallback,
  buildBlockBudgetNote,
  buildCardBlock,
  buildCarouselBlock,
  buildDataTableBlock,
} from "./constants";
import type {
  FieldMapping,
  SlackActionElement,
  SlackBlock,
  SlackButtonElement,
  SlackCardBlock,
  SlackConversionWarning,
  SlackDataTableCell,
  SlackImageBlock,
  SlackOption,
  SlackPlainText,
  SlackTextObject,
  SlackBlocksResult,
  ToSlackBlocksOptions,
} from "./types";

type ConversionContext = {
  readonly blockCap: number;
  readonly surface: "message" | "modal";
  readonly warnings: SlackConversionWarning[];
  readonly omittedPasswordNames: Set<string>;
  /** Key lists of the objects {@link exceedsButtonValueCap} met that are too wide to fit a button value, kept for the whole conversion because many buttons of a tree can hold the same object. */
  readonly widePayloadKeys: WeakMap<object, readonly string[]>;
  fieldBlockIdSequence: number;
  dateTimePairSequence: number;
  markdownCharacters: number;
  markdownExhausted: boolean;
  dataTableCharacters: number;
  inForm: boolean;
};

const SLACK_BLOCK_ID_CAP = 255;

const INTERACTIVE_TYPES = new Set([
  "Button",
  "Select",
  "DatePicker",
  "Checkbox",
  "CheckboxGroup",
  "RadioGroup",
]);

/**
 * Types whose control disappears when a card is reshaped to text. `Input` and
 * `Form` are not in {@link INTERACTIVE_TYPES} because they emit their own
 * block rather than an actions element, but a reshape loses them the same way,
 * and a `Form` gets a Submit button whether or not it carries an action.
 */
const CONTROL_TYPES = new Set([
  ...INTERACTIVE_TYPES,
  "Input",
  "Slider",
  "Form",
]);

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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

const warn = (
  context: ConversionContext,
  code: SlackConversionWarning["code"],
  component: string,
  detail: string,
) => {
  context.warnings.push({ code, component, detail });
};

const clampText = (
  value: string,
  cap: number,
  component: string,
  field: string,
  context: ConversionContext,
): string => {
  if (value.length <= cap) return value;
  warn(
    context,
    "clamped",
    component,
    `${field} was clamped to ${cap} characters.`,
  );
  return sliceAtCodePoint(value, cap);
};

// Slack resolves these in raw text, even inside code spans and after punctuation, so every occurrence is joined except after a letter or digit, where an email address would break.
const BROADCAST_MENTION =
  /(^|[^A-Za-z0-9])@(here|channel|everyone)(?![A-Za-z0-9])/gi;

// Escaping leaves a longer word such as `@channels` unjoined, so a clamp that ends the text right after the name turns it into a mention.
const CUT_BROADCAST_MENTION = /(^|[^A-Za-z0-9])@(?:here|channel|everyone)$/i;

const escapeMrkdwnEntities = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const escapeMrkdwn = (value: string): string =>
  escapeMrkdwnEntities(value).replace(
    BROADCAST_MENTION,
    `$1@${MENTION_JOINER}$2`,
  );

const SLACK_TOKEN_START = /<(?=[!@#]|[^<>\n]*\|[^<>\n]*>)/g;

const escapeSlackTokens = (text: string): string =>
  text.replace(SLACK_TOKEN_START, "&lt;");

const closingBacktickRun = (
  line: string,
  from: number,
  length: number,
): number => {
  let index = from;
  while (index < line.length) {
    if (line.charAt(index) !== "`") {
      index += 1;
      continue;
    }
    let end = index;
    while (line.charAt(end) === "`") end += 1;
    if (end - index === length) return index;
    index = end;
  }
  return -1;
};

const escapeMarkdownLine = (line: string): string => {
  let result = "";
  let text = "";
  let index = 0;
  while (index < line.length) {
    const char = line.charAt(index);
    if (char === "\\") {
      text += line.slice(index, index + 2);
      index += 2;
      continue;
    }
    if (char !== "`") {
      text += char;
      index += 1;
      continue;
    }
    let runEnd = index;
    while (line.charAt(runEnd) === "`") runEnd += 1;
    const length = runEnd - index;
    const close = closingBacktickRun(line, runEnd, length);
    if (close === -1) {
      text += line.slice(index, runEnd);
      index = runEnd;
      continue;
    }
    result += escapeSlackTokens(text) + line.slice(index, close + length);
    text = "";
    index = close + length;
  }
  return result + escapeSlackTokens(text);
};

const OPENING_FENCE = /^ {0,3}(`{3,})[^`]*$/;
const CLOSING_FENCE = /^ {0,3}(`{3,})\s*$/;

const closingFenceLine = (
  lines: readonly string[],
  from: number,
  length: number,
): number =>
  lines.findIndex(
    (line, index) =>
      index >= from && (CLOSING_FENCE.exec(line)?.[1]?.length ?? 0) >= length,
  );

// A native markdown block resolves `<!here>`, `<@U…>`, `<#C…>`, and `<url|label>` outside code, while code shows an entity literally, so only text outside a closed code fence or a single-line code span is escaped.
const escapeMarkdown = (value: string): string => {
  const lines = value.split("\n");
  const escaped: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const opening = OPENING_FENCE.exec(line)?.[1]?.length;
    const closing =
      opening === undefined ? -1 : closingFenceLine(lines, index + 1, opening);
    if (closing === -1) {
      escaped.push(escapeMarkdownLine(line));
      continue;
    }
    escaped.push(...lines.slice(index, closing + 1));
    index = closing;
  }
  return escaped.join("\n");
};

const clampEscapedMrkdwn = (
  value: string,
  cap: number,
  component: string,
  field: string,
  context: ConversionContext,
): string => {
  const clamped = clampText(value, cap, component, field, context);
  if (clamped.length === value.length) return clamped;
  const entityStart = clamped.lastIndexOf("&");
  const whole =
    entityStart > clamped.lastIndexOf(";")
      ? clamped.slice(0, entityStart)
      : clamped;
  return whole.replace(CUT_BROADCAST_MENTION, "$1");
};

const clampMrkdwn = (
  value: string,
  cap: number,
  component: string,
  field: string,
  context: ConversionContext,
): string =>
  clampEscapedMrkdwn(escapeMrkdwn(value), cap, component, field, context);

const asActionId = (
  action: unknown,
  component: string,
  context: ConversionContext,
): string =>
  clampText(
    isRecord(action) && typeof action["type"] === "string"
      ? action["type"]
      : "action",
    ACTION_ID_CAP,
    component,
    "action_id",
    context,
  );

const plainText = (text: string): SlackPlainText => ({
  type: "plain_text",
  text,
});

// An OpenStreetMap link stays under 100 characters, so these caps keep a place's section under Slack's limit with its link intact.
const PLACE_LABEL_CAP = 500;
const PLACE_DETAIL_CAP = 2000;

const escapedSection = (
  text: string,
  component: string,
  context: ConversionContext,
): SlackBlock => ({
  type: "section",
  text: {
    type: "mrkdwn",
    text: clampEscapedMrkdwn(
      text,
      SECTION_TEXT_CAP,
      component,
      "text",
      context,
    ),
  },
});

const serializeFieldBlockId = (
  sequence: number,
  fields: readonly FieldMapping[],
): string =>
  `aui:${sequence}:${JSON.stringify(
    fields.map(
      ({ actionId, name, component, inputType, offset, part, pairId }) =>
        inputType !== undefined
          ? [
              actionId,
              name,
              component,
              inputType,
              offset ?? null,
              part ?? null,
              pairId ?? null,
            ]
          : component === "Checkbox"
            ? [actionId, name, "Checkbox"]
            : [actionId, name],
    ),
  )}`;

const fieldBlockId = (
  fields: readonly FieldMapping[],
  context: ConversionContext,
): string | undefined => {
  if (fields.length === 0) return undefined;
  const sequence = context.fieldBlockIdSequence++;
  const blockId = serializeFieldBlockId(sequence, fields);
  if (blockId.length <= SLACK_BLOCK_ID_CAP) return blockId;
  for (const field of fields) {
    warn(
      context,
      "dropped",
      field.component,
      "name could not be mapped because its Slack block_id exceeded 255 characters.",
    );
  }
  return undefined;
};

const collectOmittedPasswordNames = (
  node: NormalizedUINode,
  names: Set<string>,
  depth = 0,
): void => {
  if (depth > MAX_TRAVERSAL_DEPTH) return;
  if (Array.isArray(node)) {
    for (const child of node) {
      collectOmittedPasswordNames(child, names, depth + 1);
    }
  } else if (isElement(node)) {
    if (
      node.type === "Input" &&
      node.props["inputType"] === "password" &&
      typeof node.props["name"] === "string"
    ) {
      names.add(node.props["name"]);
    }
    if (node.children !== undefined) {
      collectOmittedPasswordNames(node.children, names, depth + 1);
    }
  }
};

const isOmittedPasswordReference = (
  value: Record<string, unknown>,
  names: ReadonlySet<string>,
): boolean =>
  typeof value["$field"] === "string" &&
  names.has(value["$field"]) &&
  Object.keys(value).every((key) => key === "$field" || key === "fallback");

const withoutOmittedPasswordFallbacks = (
  value: unknown,
  names: ReadonlySet<string>,
  depth = 0,
): unknown => {
  if (depth > MAX_TRAVERSAL_DEPTH) {
    throw new RangeError("Action payload nests too deeply to sanitize.");
  }
  if (Array.isArray(value)) {
    return value.map((item) =>
      withoutOmittedPasswordFallbacks(item, names, depth + 1),
    );
  }
  if (!isRecord(value)) return value;
  if (isOmittedPasswordReference(value, names)) {
    return { $field: value["$field"] };
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      withoutOmittedPasswordFallbacks(item, names, depth + 1),
    ]),
  );
};

/** Signals an action payload whose JSON is certain to be longer than {@link BUTTON_VALUE_CAP}. */
class ActionPayloadTooLargeError extends Error {}

/** Whether JSON serializes `value` from its own shape: not a member an object omits, not a boxed primitive written as what it wraps, and not something whose `toJSON` decides the output. */
const isWrittenAsIs = (value: unknown): boolean =>
  typeof value === "object"
    ? value === null ||
      !(
        value instanceof String ||
        value instanceof Number ||
        value instanceof Boolean ||
        typeof (value as { toJSON?: unknown }).toJSON === "function"
      )
    : typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean";

/**
 * Whether an action payload serializes to more than {@link BUTTON_VALUE_CAP}
 * characters. Each value is counted at the shortest JSON it could produce, and
 * the count ends as soon as it is over the cap. An omitted password's fallback
 * adds nothing, since it never reaches the output.
 *
 * The buttons of one tree can all hold the same large value, so without this
 * every one of them would copy and serialize that value in full only for the
 * result to be dropped.
 */
const exceedsButtonValueCap = (
  payload: Record<string, unknown>,
  context: ConversionContext,
): boolean => {
  let length = 0;
  // The containers the count is currently inside, from the root inward. Once the count is over the cap they are left in place.
  const open: object[] = [];
  const passesCap = (value: unknown): boolean => {
    if (typeof value === "string") length += value.length + 2;
    else if (typeof value !== "object") length += 1;
    else if (value === null) length += 4;
    else {
      open.push(value);
      length += 2;
      if (length > BUTTON_VALUE_CAP) return true;
      if (Array.isArray(value)) {
        for (let index = 0; index < value.length; index += 1) {
          const item: unknown = value[index];
          // An array writes something for every slot, `null` at the least, so a slot is worth one character whatever it holds.
          if (passesCap(isWrittenAsIs(item) ? item : 0)) return true;
        }
      } else {
        const record = value as Record<string, unknown>;
        let keys = context.widePayloadKeys.get(record);
        if (keys === undefined) {
          keys = Object.keys(record);
          // A shared object is visited once per button that reads it, so any but a small one keeps its key list.
          if (keys.length > 16) {
            context.widePayloadKeys.set(record, keys);
          }
        }
        const reference =
          keys.length <= 2 &&
          isOmittedPasswordReference(record, context.omittedPasswordNames);
        for (const key of keys) {
          if (reference && key === "fallback") continue;
          const item = record[key];
          if (!isWrittenAsIs(item)) continue;
          length += key.length + 3;
          if (passesCap(item)) return true;
        }
      }
      open.pop();
    }
    return length > BUTTON_VALUE_CAP;
  };
  if (!isWrittenAsIs(payload) || !passesCap(payload)) return false;
  // A payload that contains itself keeps adding to the count until it is over the cap, yet `JSON.stringify` refuses it rather than finding it too long.
  if (new Set(open).size < open.length) {
    throw new TypeError("Action payload is circular.");
  }
  return true;
};

const actionValue = (
  action: unknown,
  context: ConversionContext,
): string | undefined => {
  if (!isRecord(action)) return undefined;
  const { type: _type, ...payload } = action;
  if (Object.keys(payload).length === 0) return undefined;
  if (exceedsButtonValueCap(payload, context)) {
    throw new ActionPayloadTooLargeError();
  }
  const serialized = JSON.stringify(
    context.omittedPasswordNames.size === 0
      ? payload
      : withoutOmittedPasswordFallbacks(payload, context.omittedPasswordNames),
  );
  return serialized === "{}" ? undefined : serialized;
};

const buttonElement = (
  label: string,
  buttonStyle: unknown,
  action: unknown,
  component: string,
  context: ConversionContext,
): SlackButtonElement => {
  let value: string | undefined;
  let tooLarge = false;
  try {
    value = actionValue(action, context);
  } catch (error) {
    tooLarge = error instanceof ActionPayloadTooLargeError;
    if (!tooLarge) {
      warn(
        context,
        "dropped",
        component,
        "value was dropped because the action payload could not be serialized.",
      );
    }
  }
  if (tooLarge || (value !== undefined && value.length > BUTTON_VALUE_CAP)) {
    warn(
      context,
      "dropped",
      component,
      "value was dropped because the action payload was too large to round-trip.",
    );
    value = undefined;
  }
  const style =
    buttonStyle === "primary" || buttonStyle === "danger"
      ? buttonStyle
      : undefined;
  return {
    type: "button",
    text: plainText(
      clampText(label, INTERACTIVE_TEXT_CAP, component, "label", context),
    ),
    action_id: asActionId(action, component, context),
    ...(value !== undefined ? { value } : {}),
    ...(style !== undefined ? { style } : {}),
  };
};

const optionsFrom = (
  taken: readonly unknown[],
  component: string,
  context: ConversionContext,
): SlackOption[] => {
  const options: SlackOption[] = [];
  let malformed = 0;
  let tooLong = 0;
  for (const value of taken) {
    if (
      !isRecord(value) ||
      typeof value["label"] !== "string" ||
      typeof value["value"] !== "string"
    ) {
      malformed += 1;
      continue;
    }
    if (value["value"].length > OPTION_VALUE_CAP) {
      tooLong += 1;
      continue;
    }
    const description = asString(value["description"]);
    options.push({
      text: plainText(
        clampText(
          value["label"],
          INTERACTIVE_TEXT_CAP,
          component,
          "option label",
          context,
        ),
      ),
      value: value["value"],
      ...(description
        ? {
            description: plainText(
              clampText(
                description,
                INTERACTIVE_TEXT_CAP,
                component,
                "option description",
                context,
              ),
            ),
          }
        : {}),
    });
  }
  if (malformed > 0) {
    warn(
      context,
      "dropped",
      component,
      `${malformed} ${malformed === 1 ? "option was" : "options were"} dropped for want of a string label and value.`,
    );
  }
  if (tooLong > 0) {
    warn(
      context,
      "dropped",
      component,
      `${tooLong} ${tooLong === 1 ? "option was" : "options were"} dropped because ${tooLong === 1 ? "its value is" : "their values are"} longer than ${OPTION_VALUE_CAP} characters.`,
    );
  }
  return options;
};

const toActionElement = (
  element: NormalizedUIElement,
  context: ConversionContext,
): SlackActionElement | SlackActionElement[] | undefined => {
  const { props, action } = element;
  if (props["required"] === true)
    warn(
      context,
      "dropped",
      element.type,
      "required cannot be enforced in a Slack actions block.",
    );
  if (
    element.type === "DatePicker" &&
    (props["min"] !== undefined || props["max"] !== undefined)
  )
    warn(
      context,
      "dropped",
      "DatePicker",
      "min and max cannot be enforced by Slack pickers.",
    );
  switch (element.type) {
    case "Button":
      return buttonElement(
        asTextValue(props["label"]),
        props["buttonStyle"],
        action,
        "Button",
        context,
      );
    case "Select": {
      const rawOptions = Array.isArray(props["options"])
        ? props["options"]
        : [];
      const { items: takenOptions, truncated } = copyBounded(
        rawOptions,
        SELECT_OPTION_CAP,
      );
      if (truncated) {
        warn(
          context,
          "clamped",
          "Select",
          `options were clamped to ${SELECT_OPTION_CAP} entries.`,
        );
      }
      const options = optionsFrom(takenOptions, "Select", context);
      if (takenOptions.length && !options.length) return undefined;
      const placeholder = clampText(
        asTextValue(props["placeholder"]),
        PLACEHOLDER_TEXT_CAP,
        "Select",
        "placeholder",
        context,
      );
      const defaultValue = props["defaultValue"];
      const initialOption =
        typeof defaultValue === "string"
          ? options.find((option) => option.value === defaultValue)
          : undefined;
      return {
        type: "static_select",
        action_id: asActionId(action, "Select", context),
        options,
        ...(initialOption !== undefined
          ? { initial_option: initialOption }
          : {}),
        ...(placeholder ? { placeholder: plainText(placeholder) } : {}),
      };
    }
    case "DatePicker": {
      const rawDate = asString(props["value"]);
      const inputType = props["inputType"];
      if (inputType === "time" || inputType === "datetime") {
        const actionId = asActionId(action, "DatePicker", context);
        const temporal = classifyTemporal(rawDate);
        const parts = splitTemporalMinutes(rawDate);
        if (
          (inputType === "time" && temporal.kind === "time") ||
          (inputType === "datetime" && temporal.kind === "floating")
        ) {
          if (parts?.droppedPrecision) {
            warn(
              context,
              "dropped",
              "DatePicker",
              "Seconds were dropped because Slack timepickers only support minute precision.",
            );
          }
          const timePicker: SlackActionElement = {
            type: "timepicker",
            action_id: actionId,
            initial_time: parts!.time,
          };
          return inputType === "time"
            ? timePicker
            : [
                {
                  type: "datepicker",
                  action_id: actionId,
                  initial_date: parts!.date!,
                },
                timePicker,
              ];
        }
        if (inputType === "datetime" && temporal.kind === "instant") {
          if (
            temporal.epochMs % 1000 !== 0 ||
            /[1-9]/.test(temporal.subMillisecondDigits ?? "")
          ) {
            warn(
              context,
              "dropped",
              "DatePicker",
              "Fractional seconds were dropped because Slack datetimepickers only support second precision.",
            );
          }
          return {
            type: "datetimepicker",
            action_id: actionId,
            initial_date_time: Math.floor(temporal.epochMs / 1000),
          };
        }
        if (rawDate)
          warn(
            context,
            "dropped",
            "DatePicker",
            `value did not match the ${inputType} format and was dropped.`,
          );
        return {
          type: inputType === "time" ? "timepicker" : "datetimepicker",
          action_id: actionId,
        };
      }
      const initialDate = DATE_PATTERN.test(rawDate) ? rawDate : undefined;
      if (rawDate && initialDate === undefined) {
        warn(
          context,
          "dropped",
          "DatePicker",
          "value did not match the YYYY-MM-DD format and was dropped.",
        );
      }
      return {
        type: "datepicker",
        action_id: asActionId(action, "DatePicker", context),
        ...(initialDate !== undefined ? { initial_date: initialDate } : {}),
      };
    }
    case "Checkbox": {
      // The name is the option's value, and `decodeBlockAction` reads it back, so a name Slack would refuse drops the checkbox rather than being shortened.
      const name = asString(props["name"]);
      if (name.length > OPTION_VALUE_CAP) {
        warn(
          context,
          "dropped",
          "Checkbox",
          `checkbox was dropped because its name is longer than ${OPTION_VALUE_CAP} characters.`,
        );
        return undefined;
      }
      const label = clampText(
        asTextValue(props["label"]),
        INTERACTIVE_TEXT_CAP,
        "Checkbox",
        "label",
        context,
      );
      const option: SlackOption = {
        text: plainText(label),
        value: name || label,
      };
      return {
        type: "checkboxes",
        action_id: asActionId(action, "Checkbox", context),
        options: [option],
        ...(props["defaultChecked"] === true
          ? { initial_options: [option] }
          : {}),
      };
    }
    case "CheckboxGroup": {
      const rawOptions = Array.isArray(props["options"])
        ? props["options"]
        : [];
      const { items: takenOptions, truncated } = copyBounded(
        rawOptions,
        CHECKBOX_OPTION_CAP,
      );
      if (truncated) {
        warn(
          context,
          "clamped",
          "CheckboxGroup",
          `options were clamped to ${CHECKBOX_OPTION_CAP} entries.`,
        );
      }
      const options = optionsFrom(takenOptions, "CheckboxGroup", context);
      if (takenOptions.length && !options.length) return undefined;
      const defaultValue = Array.isArray(props["defaultValue"])
        ? props["defaultValue"]
        : [];
      const initialOptions = options.filter((option) =>
        defaultValue.includes(option.value),
      );
      return {
        type: "checkboxes",
        action_id: asActionId(action, "CheckboxGroup", context),
        options,
        ...(initialOptions.length > 0
          ? { initial_options: initialOptions }
          : {}),
      };
    }
    case "RadioGroup": {
      const rawOptions = Array.isArray(props["options"])
        ? props["options"]
        : [];
      const { items: takenOptions, truncated } = copyBounded(
        rawOptions,
        RADIO_OPTION_CAP,
      );
      if (truncated) {
        warn(
          context,
          "clamped",
          "RadioGroup",
          `options were clamped to ${RADIO_OPTION_CAP} entries.`,
        );
      }
      const options = optionsFrom(takenOptions, "RadioGroup", context);
      if (takenOptions.length && !options.length) return undefined;
      const selectedValue =
        typeof props["value"] === "string"
          ? props["value"]
          : asString(props["defaultValue"]);
      const initialOption = options.find(
        (option) => option.value === selectedValue,
      );
      return {
        type: "radio_buttons",
        action_id: asActionId(action, "RadioGroup", context),
        options,
        ...(initialOption !== undefined
          ? { initial_option: initialOption }
          : {}),
      };
    }
    default:
      return undefined;
  }
};

const normalizedList = (
  node: NormalizedUINode | undefined,
): NormalizedUINode[] => {
  if (node === undefined || node === null) return [];
  if (!Array.isArray(node)) return [node];
  return node.flatMap((child) => normalizedList(child));
};

const convertFacts = (
  facts: readonly NormalizedUIElement[],
  context: ConversionContext,
): SlackBlock[] => {
  const fields = facts.map((fact) => {
    const label = escapeMrkdwn(asTextValue(fact.props["label"]));
    const value = escapeMrkdwn(asTextValue(fact.props["value"]));
    const delta = fact.props["delta"];
    const deltaText =
      typeof delta === "string"
        ? escapeMrkdwn(
            formatFactDelta(delta, factTrend(delta, fact.props["trend"])),
          )
        : undefined;
    return {
      type: "mrkdwn" as const,
      text: clampEscapedMrkdwn(
        `*${label}*\n${deltaText === undefined ? value : `${value} (${deltaText})`}`,
        FACT_FIELD_TEXT_CAP,
        "Fact",
        "field",
        context,
      ),
    };
  });
  const blocks: SlackBlock[] = [];
  for (let index = 0; index < fields.length; index += FACT_FIELD_CAP) {
    blocks.push({
      type: "section",
      fields: fields.slice(index, index + FACT_FIELD_CAP),
    });
  }
  return blocks;
};

const convertActions = (
  elements: readonly NormalizedUIElement[],
  context: ConversionContext,
): SlackBlock[] => {
  const converted = elements.flatMap((source) => {
    const result = toActionElement(source, context);
    if (result === undefined) return [];
    const controls = Array.isArray(result) ? result : [result];
    const inputType =
      source.type === "DatePicker" ? source.props["inputType"] : undefined;
    const temporal =
      inputType === "datetime"
        ? classifyTemporal(asString(source.props["value"]))
        : undefined;
    const pairId =
      controls.length > 1 ? context.dateTimePairSequence++ : undefined;
    return controls.map((element) => {
      const name = asString(source.props["name"]);
      const field: FieldMapping | undefined =
        inputType === "time" || inputType === "datetime"
          ? {
              actionId: element.action_id,
              name,
              component: source.type,
              inputType,
              ...(temporal?.kind === "instant"
                ? { offset: temporal.offset }
                : {}),
              ...(pairId !== undefined
                ? ({
                    part: element.type === "datepicker" ? "date" : "time",
                    pairId,
                  } as const)
                : {}),
            }
          : name
            ? { actionId: element.action_id, name, component: source.type }
            : undefined;
      return { element, field };
    });
  });
  const blocks: SlackBlock[] = [];
  const groups: (typeof converted)[] = [];
  let group: typeof converted = [];
  let actionIds = new Set<string>();
  const fieldsFor = (entries: typeof converted): FieldMapping[] =>
    entries.flatMap(({ field }) => (field === undefined ? [] : [field]));
  for (const entry of converted) {
    const repeatedMappedActionId =
      actionIds.has(entry.element.action_id) &&
      (entry.field !== undefined ||
        group.some(
          (candidate) =>
            candidate.element.action_id === entry.element.action_id &&
            candidate.field !== undefined,
        ));
    if (group.length === ACTIONS_ELEMENT_CAP || repeatedMappedActionId) {
      groups.push(group);
      group = [];
      actionIds = new Set();
    }
    group.push(entry);
    actionIds.add(entry.element.action_id);
  }
  if (group.length > 0) groups.push(group);
  const mappedGroups: (typeof converted)[] = [];
  let nextSequence = context.fieldBlockIdSequence;
  for (const entries of groups) {
    let current: typeof converted = [];
    for (const entry of entries) {
      const candidate = [...current, entry];
      const fields = fieldsFor(candidate);
      const blockId =
        fields.length > 0
          ? serializeFieldBlockId(nextSequence, fields)
          : undefined;
      if (
        current.length > 0 &&
        fields.length > fieldsFor(current).length &&
        blockId !== undefined &&
        blockId.length > SLACK_BLOCK_ID_CAP
      ) {
        mappedGroups.push(current);
        if (fieldsFor(current).length > 0) nextSequence += 1;
        current = [entry];
      } else {
        current = candidate;
      }
    }
    if (current.length > 0) {
      mappedGroups.push(current);
      if (fieldsFor(current).length > 0) nextSequence += 1;
    }
  }
  for (const group of mappedGroups) {
    const fields = fieldsFor(group);
    const blockId = fieldBlockId(fields, context);
    blocks.push({
      type: "actions",
      ...(blockId !== undefined ? { block_id: blockId } : {}),
      elements: group.map(({ element }) => element),
    });
  }
  return blocks;
};

const cardActionButtons = (
  element: NormalizedUIElement,
  context: ConversionContext,
): SlackButtonElement[] => {
  const { confirm, cancel } = element.props;
  const formAction =
    element.props["asForm"] === true ? element.action : undefined;
  const buttons: SlackButtonElement[] = [];
  if (isRecord(confirm)) {
    buttons.push(
      buttonElement(
        asTextValue(confirm["label"]),
        "primary",
        readReserved(confirm, "action") ?? formAction,
        "Card",
        context,
      ),
    );
  } else if (formAction !== undefined) {
    buttons.push(
      buttonElement("Submit", "primary", formAction, "Card", context),
    );
  }
  if (isRecord(cancel)) {
    buttons.push(
      buttonElement(
        asTextValue(cancel["label"]),
        undefined,
        readReserved(cancel, "action"),
        "Card",
        context,
      ),
    );
  }
  return buttons;
};

const cardHasButtons = (element: NormalizedUIElement): boolean =>
  isRecord(element.props["confirm"]) ||
  isRecord(element.props["cancel"]) ||
  (element.props["asForm"] === true && element.action !== undefined);

const cardTitleText = (
  props: Readonly<Record<string, unknown>>,
): string | undefined => {
  const rawTitle = asTextValue(props["title"]);
  return rawTitle || undefined;
};

const isCardNoOp = (node: NormalizedUINode): boolean =>
  isElement(node) && (node.type === "Spacer" || node.type === "Icon");

const NUMERIC_TEXT_PROPS: ReadonlyMap<string, readonly string[]> = new Map([
  ["Text", ["value"]],
  ["Caption", ["value"]],
  ["Badge", ["value"]],
  ["Fact", ["value", "label"]],
  ["Header", ["text"]],
  ["Alert", ["title", "description"]],
  ["Card", ["title"]],
  ["Checkbox", ["label"]],
  ["Button", ["label"]],
]);

const collectText = (
  node: NormalizedUINode | undefined,
  depth: number,
): string[] => {
  if (node === undefined || node === null || depth > MAX_TRAVERSAL_DEPTH) {
    return [];
  }
  if (typeof node === "string" || typeof node === "number") {
    return [String(node)];
  }
  if (Array.isArray(node)) {
    return node.flatMap((child) => collectText(child, depth + 1));
  }
  const element = node as NormalizedUIElement;
  const own = ["text", "value", "label", "title", "description"]
    .map((key) => {
      const value = element.props[key];
      return typeof value === "number" &&
        Number.isFinite(value) &&
        NUMERIC_TEXT_PROPS.get(element.type)?.includes(key)
        ? String(value)
        : value;
    })
    .filter((value): value is string => typeof value === "string");
  return [...own, ...collectText(element.children, depth + 1)];
};

/**
 * The image block for an `Image` element's `src` and `alt`, with the alt text
 * clamped. An image whose URL is longer than Slack accepts is dropped, since a
 * shortened URL would point somewhere else.
 */
const imageFrom = (
  props: Readonly<Record<string, unknown>>,
  component: string,
  field: string,
  context: ConversionContext,
): SlackImageBlock | undefined => {
  const imageUrl = asString(props["src"]);
  if (imageUrl.length > IMAGE_URL_CAP) {
    warn(
      context,
      "dropped",
      component,
      `${field} was dropped because its URL is longer than ${IMAGE_URL_CAP} characters.`,
    );
    return undefined;
  }
  return {
    type: "image",
    image_url: imageUrl,
    alt_text: clampText(
      asString(props["alt"]),
      IMAGE_ALT_TEXT_CAP,
      component,
      `${field} alt text`,
      context,
    ),
  };
};

type CardFields = {
  /** The props of the first `Image` child, which becomes the hero image. */
  readonly heroImageProps: Readonly<Record<string, unknown>> | undefined;
  readonly bodyRaw: string | undefined;
  readonly subtextRaw: string | undefined;
  readonly leftover: readonly NormalizedUINode[];
};

/**
 * Scans a card's children for the pieces the native card block shape can
 * carry (a hero image, body text, and subtext), each taken from the first
 * matching child. Anything left over means the card cannot map cleanly onto
 * the native shape.
 */
const extractCardFields = (element: NormalizedUIElement): CardFields => {
  const children = normalizedList(element.children);
  let heroImageProps: Readonly<Record<string, unknown>> | undefined;
  let bodyRaw: string | undefined;
  let subtextRaw: string | undefined;
  const leftover: NormalizedUINode[] = [];
  for (const child of children) {
    if (
      heroImageProps === undefined &&
      isElement(child) &&
      child.type === "Image"
    ) {
      heroImageProps = child.props;
      continue;
    }
    if (
      bodyRaw === undefined &&
      isElement(child) &&
      (child.type === "Text" || child.type === "Markdown")
    ) {
      bodyRaw = asTextValue(child.props["value"]);
      continue;
    }
    if (
      subtextRaw === undefined &&
      isElement(child) &&
      child.type === "Caption"
    ) {
      subtextRaw = asTextValue(child.props["value"]);
      continue;
    }
    if (isCardNoOp(child)) continue;
    leftover.push(child);
  }
  return { heroImageProps, bodyRaw, subtextRaw, leftover };
};

/** Assembles a native card block, clamping its hero image, body and subtext. */
const assembleCleanCard = (
  titleText: string | undefined,
  fields: CardFields,
  buttons: readonly SlackButtonElement[],
  context: ConversionContext,
): SlackCardBlock => {
  const heroImage =
    fields.heroImageProps !== undefined
      ? imageFrom(fields.heroImageProps, "Card", "hero image", context)
      : undefined;
  const body: SlackTextObject | undefined =
    fields.bodyRaw !== undefined
      ? {
          type: "mrkdwn",
          text: clampMrkdwn(
            fields.bodyRaw,
            CARD_BODY_CAP,
            "Card",
            "body",
            context,
          ),
        }
      : undefined;
  const subtext: SlackTextObject | undefined =
    fields.subtextRaw !== undefined
      ? {
          type: "mrkdwn",
          text: clampMrkdwn(
            fields.subtextRaw,
            CARD_SUBTEXT_CAP,
            "Card",
            "subtext",
            context,
          ),
        }
      : undefined;
  const { items: boundedButtons, truncated } = copyBounded(
    buttons,
    CARD_ACTIONS_CAP,
  );
  if (truncated) {
    warn(
      context,
      "clamped",
      "Card",
      `actions were clamped to ${CARD_ACTIONS_CAP} entries.`,
    );
  }
  return buildCardBlock({
    ...(heroImage !== undefined ? { heroImage } : {}),
    ...(titleText !== undefined
      ? {
          title: {
            type: "mrkdwn",
            text: clampMrkdwn(
              titleText,
              CARD_TITLE_CAP,
              "Card",
              "title",
              context,
            ),
          },
        }
      : {}),
    ...(body !== undefined ? { body } : {}),
    ...(subtext !== undefined ? { subtext } : {}),
    ...(boundedButtons.length > 0 ? { actions: boundedButtons } : {}),
  });
};

/**
 * A card requires at least one of `hero_image`, `title`, `body`, or `actions`
 * (see {@link SlackCardBlock}); a card with none of them is not a valid
 * native block and must be dropped instead of emitted.
 */
const isEmptyCard = (card: SlackCardBlock): boolean =>
  card.hero_image === undefined &&
  card.title === undefined &&
  card.body === undefined &&
  (card.actions === undefined || card.actions.length === 0);

const convertFormChildren = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const wasInForm = context.inForm;
  context.inForm = true;
  try {
    return convertSequence(element.children, context, depth + 1);
  } finally {
    context.inForm = wasInForm;
  }
};

const convertCard = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const titleText = cardTitleText(element.props);
  const fields = extractCardFields(element);
  const buttons = cardActionButtons(element, context);

  if (fields.leftover.length > 0) {
    warn(
      context,
      "fallback",
      "Card",
      "A card with content beyond hero_image, body, subtext, and actions was rendered inline.",
    );
    return [
      ...(titleText
        ? [
            {
              type: "header" as const,
              text: plainText(
                clampText(titleText, CARD_TITLE_CAP, "Card", "title", context),
              ),
            },
          ]
        : []),
      ...(element.props["asForm"] === true
        ? convertFormChildren(element, context, depth)
        : convertSequence(element.children, context, depth + 1)),
      ...(buttons.length > 0
        ? [{ type: "actions" as const, elements: buttons }]
        : []),
    ];
  }
  const card = assembleCleanCard(titleText, fields, buttons, context);
  if (isEmptyCard(card)) {
    warn(
      context,
      "dropped",
      "Card",
      "A card with none of hero_image, title, body, or actions was dropped.",
    );
    return [];
  }
  return [card];
};

/** The content kinds a reshaped carousel card cannot carry, in report order. */
const LOST_CONTENT_KINDS = ["images", "tables", "charts", "controls"] as const;

const listPhrase = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/**
 * Collects the kinds of content a reshape drops, walking the same tree
 * {@link collectText} does so a node nested below the top level counts too.
 * These are exactly the pieces text cannot represent: an image has no text, a
 * table and a chart carry theirs in array props, and a control is behavior,
 * whether or not it carries an action of its own. An `$action` counts only on
 * a node that renders a control from it, since a `Box` or a `Row` carrying one
 * renders no control on the clean path either.
 */
const scanLostContent = (
  node: NormalizedUINode | undefined,
  into: Set<string>,
  depth: number,
): void => {
  if (depth > MAX_TRAVERSAL_DEPTH) return;
  if (Array.isArray(node)) {
    for (const child of node) scanLostContent(child, into, depth + 1);
    return;
  }
  if (node === undefined || !isElement(node)) return;
  if (
    CONTROL_TYPES.has(node.type) ||
    (node.type === "ListViewItem" && isRecord(node.action)) ||
    (node.type === "Card" && cardHasButtons(node))
  ) {
    into.add("controls");
  }
  if (node.type === "Image") into.add("images");
  if (node.type === "Table") into.add("tables");
  if (node.type === "Chart") into.add("charts");
  scanLostContent(node.children, into, depth + 1);
};

/**
 * Degrades a card that cannot map cleanly into a title-and-body card block.
 * A carousel cannot fall back to a block sequence like a standalone card can,
 * so the card is reshaped to the two text fields the block has. Text reachable
 * by {@link collectText} survives at any depth; an image, a table, a chart,
 * and a control do not, and are reported separately from the reshape itself.
 */
const degradeCard = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackCardBlock => {
  const rawTitle = asTextValue(element.props["title"]);
  const textChunks = collectText(element.children, depth + 1);
  const titleSource = rawTitle || textChunks[0] || "";
  const bodyChunks = rawTitle ? textChunks : textChunks.slice(1);
  const titleText = clampMrkdwn(
    titleSource,
    CARD_TITLE_CAP,
    "Card",
    "title",
    context,
  );
  const bodyText = clampMrkdwn(
    bodyChunks.join("\n"),
    CARD_BODY_CAP,
    "Card",
    "body",
    context,
  );
  warn(
    context,
    "fallback",
    "Card",
    "A card inside a carousel was reshaped to title and body.",
  );
  const lostKinds = new Set<string>();
  if (cardHasButtons(element)) {
    lostKinds.add("controls");
  }
  scanLostContent(element.children, lostKinds, depth + 1);
  const lost = LOST_CONTENT_KINDS.filter((kind) => lostKinds.has(kind));
  if (lost.length > 0) {
    warn(
      context,
      "dropped",
      "Card",
      `A reshaped carousel card's ${listPhrase(lost)} were dropped.`,
    );
  }
  return buildCardBlock({
    ...(titleText ? { title: { type: "mrkdwn", text: titleText } } : {}),
    ...(bodyText ? { body: { type: "mrkdwn", text: bodyText } } : {}),
  });
};

const convertCarouselCard = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackCardBlock | undefined => {
  const fields = extractCardFields(element);
  const card =
    fields.leftover.length === 0
      ? assembleCleanCard(
          cardTitleText(element.props),
          fields,
          cardActionButtons(element, context),
          context,
        )
      : degradeCard(element, context, depth);
  if (isEmptyCard(card)) {
    warn(
      context,
      "dropped",
      "Card",
      "A card with none of hero_image, title, body, or actions was dropped.",
    );
    return undefined;
  }
  return card;
};

const isBadgeOrCaption = (
  node: NormalizedUINode,
): node is NormalizedUIElement =>
  isElement(node) && (node.type === "Badge" || node.type === "Caption");

const contextRow = (
  element: NormalizedUIElement,
  context: ConversionContext,
): SlackBlock[] | undefined => {
  const allChildren = normalizedList(element.children);
  const children = allChildren.filter(isBadgeOrCaption);
  if (allChildren.length === 0 || children.length !== allChildren.length) {
    return undefined;
  }
  const { items: boundedChildren, truncated } = copyBounded(
    children,
    CONTEXT_ELEMENT_CAP,
  );
  if (truncated) {
    warn(
      context,
      "clamped",
      "Row",
      `context elements were clamped to ${CONTEXT_ELEMENT_CAP} entries.`,
    );
  }
  return [
    {
      type: "context",
      elements: boundedChildren.map((child) => ({
        type: "mrkdwn",
        text: clampMrkdwn(
          asTextValue(child.props["value"]),
          CONTEXT_TEXT_CAP,
          child.type,
          "value",
          context,
        ),
      })),
    },
  ];
};

const convertListItem = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock => {
  const text = clampMrkdwn(
    collectText(element.children, depth + 1).join("\n"),
    SECTION_TEXT_CAP,
    "ListViewItem",
    "text",
    context,
  );
  const accessory = isRecord(element.action)
    ? buttonElement("Open", undefined, element.action, "ListViewItem", context)
    : undefined;
  return {
    type: "section",
    text: { type: "mrkdwn", text },
    ...(accessory !== undefined ? { accessory } : {}),
  };
};

/**
 * Converts a child whose output is thrown away, and reports whether anything
 * was lost with it. A scratch context keeps the throwaway out of the shared
 * markdown and data-table budgets that surviving blocks still need; only its
 * `dropped` warnings are forwarded, because those describe the tree the caller
 * wrote, while a clamp or a fallback would describe content never delivered.
 * The scratch markdown budget starts out spent: a `Markdown` yields one block
 * with or without it, so the answer is the same, while an open budget would
 * pay for a full native escape on every discarded child.
 */
const discardedChild = (
  child: NormalizedUINode,
  context: ConversionContext,
  depth: number,
): boolean => {
  const scratch: ConversionContext = {
    ...context,
    warnings: [],
    markdownExhausted: true,
  };
  const produced = convertSequence(child, scratch, depth).length > 0;
  const lost = scratch.warnings.filter((warning) => warning.code === "dropped");
  context.warnings.push(...lost);
  return produced || lost.length > 0;
};

const convertListView = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const items: NormalizedUIElement[] = [];
  let discarded = 0;
  for (const child of normalizedList(element.children)) {
    if (isElement(child) && child.type === "ListViewItem") {
      items.push(child);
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
  return items.flatMap((item, index) => [
    ...(index > 0 ? [{ type: "divider" as const }] : []),
    convertListItem(item, context, depth + 1),
  ]);
};

const convertCarousel = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const cardChildren: NormalizedUIElement[] = [];
  let droppedCards = 0;
  for (const child of normalizedList(element.children)) {
    if (isElement(child) && child.type === "Card") {
      cardChildren.push(child);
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
  const { items: boundedCards, truncated } = copyBounded(
    cardChildren,
    CAROUSEL_CARD_CAP,
  );
  if (truncated) {
    warn(
      context,
      "clamped",
      "Carousel",
      `cards were clamped to ${CAROUSEL_CARD_CAP} entries.`,
    );
  }
  const cards = boundedCards
    .map((card) => convertCarouselCard(card, context, depth + 1))
    .filter((card): card is SlackCardBlock => card !== undefined);
  if (cards.length < CAROUSEL_CARD_MIN) {
    warn(
      context,
      "dropped",
      "Carousel",
      "A carousel without renderable cards was dropped.",
    );
    return [];
  }
  return [buildCarouselBlock(cards)];
};

const toDataTableCell = (
  value: unknown,
  format: unknown,
): SlackDataTableCell | undefined => {
  if (typeof value === "number" && format === undefined) {
    return { type: "raw_number", text: String(value) };
  }
  if (typeof value === "string" || typeof value === "boolean") {
    return { type: "raw_text", text: formatValue(value, format) };
  }
  if (typeof value === "number") {
    return { type: "raw_text", text: formatValue(value, format) };
  }
  return undefined;
};

const rowCharacters = (row: readonly SlackDataTableCell[]): number =>
  row.reduce((sum, cell) => sum + cell.text.length, 0);

const convertTable = (
  element: NormalizedUIElement,
  context: ConversionContext,
): SlackBlock[] => {
  const rawColumns = Array.isArray(element.props["columns"])
    ? element.props["columns"]
    : [];
  const rawRows = Array.isArray(element.props["rows"])
    ? element.props["rows"]
    : [];
  const { items: takenColumns, truncated: columnsTruncated } = copyBounded(
    rawColumns,
    DATA_TABLE_COLUMN_CAP,
  );
  const { items: takenRows, truncated: rowsTruncated } = copyBounded(
    rawRows,
    DATA_TABLE_ROW_CAP,
  );
  if (columnsTruncated) {
    warn(
      context,
      "clamped",
      "Table",
      `columns were clamped to ${DATA_TABLE_COLUMN_CAP} entries.`,
    );
  }
  if (rowsTruncated) {
    warn(
      context,
      "clamped",
      "Table",
      `rows were clamped to ${DATA_TABLE_ROW_CAP} entries.`,
    );
  }

  const unlabeled = takenColumns.filter(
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
  const columnHeaderRow: SlackDataTableCell[] = takenColumns.map((column) => ({
    type: "raw_text" as const,
    text: isRecord(column) ? asString(column["label"]) : "",
  }));
  const dataRows: SlackDataTableCell[][] = takenRows.map((row) =>
    (Array.isArray(row)
      ? copyBounded(row, DATA_TABLE_COLUMN_CAP).items
      : []
    ).map(
      (value, index) =>
        toDataTableCell(
          value,
          isRecord(takenColumns[index])
            ? takenColumns[index]["format"]
            : undefined,
        ) ?? { type: "raw_text" as const, text: "" },
    ),
  );
  const width = Math.max(
    columnHeaderRow.length,
    0,
    ...dataRows.map((row) => row.length),
  );
  const padRow = (row: SlackDataTableCell[]): SlackDataTableCell[] =>
    row.length >= width
      ? row
      : [
          ...row,
          ...Array.from({ length: width - row.length }, () => ({
            type: "raw_text" as const,
            text: "",
          })),
        ];
  const headerRow = padRow(columnHeaderRow);

  const headerCharacters = rowCharacters(headerRow);
  if (context.dataTableCharacters + headerCharacters > DATA_TABLE_CHAR_BUDGET) {
    warn(
      context,
      "dropped",
      "Table",
      `the table was dropped because its header row exceeds the ${DATA_TABLE_CHAR_BUDGET}-character table budget.`,
    );
    return [];
  }

  const kept: SlackDataTableCell[][] = [headerRow];
  let tableCharacters = headerCharacters;
  let budgetClamped = false;
  for (const row of dataRows.map(padRow)) {
    const chars = rowCharacters(row);
    if (
      context.dataTableCharacters + tableCharacters + chars >
      DATA_TABLE_CHAR_BUDGET
    ) {
      budgetClamped = true;
      break;
    }
    kept.push(row);
    tableCharacters += chars;
  }
  context.dataTableCharacters += tableCharacters;
  if (budgetClamped) {
    warn(
      context,
      "clamped",
      "Table",
      `rows were clamped to fit the ${DATA_TABLE_CHAR_BUDGET}-character table budget.`,
    );
  }

  return [buildDataTableBlock(kept)];
};

const convertElement = (
  element: NormalizedUIElement,
  context: ConversionContext,
  depth: number,
): SlackBlock[] => {
  const { props } = element;
  switch (element.type) {
    case "Header":
      return [
        {
          type: "header",
          text: plainText(
            clampText(
              asTextValue(props["text"]),
              HEADER_TEXT_CAP,
              "Header",
              "text",
              context,
            ),
          ),
        },
      ];
    case "Text":
      return [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: clampMrkdwn(
              asTextValue(props["value"]),
              SECTION_TEXT_CAP,
              "Text",
              "value",
              context,
            ),
          },
        },
      ];
    case "Caption":
    case "Badge":
      return [
        {
          type: "context",
          elements: [
            {
              type: "mrkdwn",
              text: clampMrkdwn(
                asTextValue(props["value"]),
                CONTEXT_TEXT_CAP,
                element.type,
                "value",
                context,
              ),
            },
          ],
        },
      ];
    case "Fact":
      return convertFacts([element], context);
    case "Image": {
      const image = imageFrom(props, "Image", "image", context);
      return image === undefined ? [] : [image];
    }
    case "Divider":
      return [{ type: "divider" }];
    case "Button":
    case "Select":
    case "DatePicker":
    case "Checkbox":
    case "CheckboxGroup":
    case "RadioGroup":
      return convertActions([element], context);
    case "Slider": {
      const label = clampText(
        asString(props["label"]),
        INPUT_LABEL_CAP,
        "Slider",
        "label",
        context,
      );
      const min = asFiniteNumber(props["min"]);
      const max = asFiniteNumber(props["max"]);
      const step = asFiniteNumber(props["step"]);
      const defaultValue = asFiniteNumber(props["defaultValue"]);
      const actionId = asActionId(element.action, "Slider", context);
      const name = props["name"];
      const blockId = fieldBlockId(
        typeof name === "string" && name.length > 0
          ? [{ actionId, name, component: "Slider" }]
          : [],
        context,
      );
      return [
        {
          type: "input",
          ...(blockId !== undefined ? { block_id: blockId } : {}),
          label: plainText(label),
          element: {
            type: "number_input",
            action_id: actionId,
            ...(min !== undefined ? { min_value: min } : {}),
            ...(max !== undefined ? { max_value: max } : {}),
            ...(defaultValue !== undefined
              ? { initial_value: defaultValue }
              : {}),
            ...([step, min, max, defaultValue].some(
              (value) => value !== undefined && !Number.isInteger(value),
            )
              ? { is_decimal_allowed: true }
              : {}),
          },
        } as unknown as SlackBlock,
      ];
    }
    case "Input": {
      if (props["inputType"] === "password") {
        warn(
          context,
          "dropped",
          "Input",
          "Password input was replaced by a Slack omission note.",
        );
        return [
          {
            type: "context",
            elements: [
              { type: "mrkdwn", text: "Password input omitted on Slack." },
            ],
          },
        ];
      }
      const label = clampText(
        asString(props["label"]),
        INPUT_LABEL_CAP,
        "Input",
        "label",
        context,
      );
      const placeholder = clampText(
        asString(props["placeholder"]),
        PLACEHOLDER_TEXT_CAP,
        "Input",
        "placeholder",
        context,
      );
      const actionId = asActionId(element.action, "Input", context);
      const name = props["name"];
      const blockId = fieldBlockId(
        typeof name === "string" && name.length > 0
          ? [{ actionId, name, component: "Input" }]
          : [],
        context,
      );
      const defaultValue = props["defaultValue"];
      const minLength = props["minLength"];
      const maxLength = props["maxLength"];
      const textual = props["inputType"] !== "number";
      for (const [key, value] of [
        ["minLength", minLength],
        ["maxLength", maxLength],
      ] as const) {
        if (
          textual &&
          value !== undefined &&
          (typeof value !== "number" ||
            !Number.isInteger(value) ||
            value < (key === "minLength" ? 0 : 1) ||
            value > 3000)
        )
          warn(
            context,
            "dropped",
            "Input",
            `${key} cannot be expressed by Slack.`,
          );
      }
      if (props["min"] !== undefined || props["max"] !== undefined)
        warn(
          context,
          "dropped",
          "Input",
          "Numeric min and max cannot be enforced by Slack plain text inputs.",
        );
      const multiline =
        props["multiline"] === true &&
        (props["inputType"] === undefined || props["inputType"] === "text");
      const dispatchAction =
        !context.inForm &&
        !multiline &&
        typeof element.action?.type === "string" &&
        element.action.type.length > 0;
      return [
        {
          type: "input",
          ...(props["required"] === false ? { optional: true } : {}),
          ...(blockId !== undefined ? { block_id: blockId } : {}),
          label: plainText(label),
          ...(dispatchAction ? { dispatch_action: true } : {}),
          element: {
            type: "plain_text_input",
            action_id: actionId,
            ...(textual &&
            typeof minLength === "number" &&
            Number.isInteger(minLength) &&
            minLength > 0 &&
            minLength <= 3000
              ? { min_length: minLength }
              : {}),
            ...(textual &&
            typeof maxLength === "number" &&
            Number.isInteger(maxLength) &&
            maxLength > 0 &&
            maxLength <= 3000
              ? { max_length: maxLength }
              : {}),
            ...(dispatchAction
              ? {
                  dispatch_action_config: {
                    trigger_actions_on: ["on_enter_pressed" as const],
                  },
                }
              : {}),
            ...(multiline ? { multiline: true } : {}),
            ...(typeof defaultValue === "string" && defaultValue
              ? { initial_value: defaultValue }
              : {}),
            ...(placeholder ? { placeholder: plainText(placeholder) } : {}),
          },
        },
      ];
    }
    case "Alert": {
      const tone =
        props["tone"] === "success" ||
        props["tone"] === "warning" ||
        props["tone"] === "danger"
          ? props["tone"]
          : "info";
      const titleText = asTextValue(props["title"]);
      const description = asTextValue(props["description"]);
      if (context.surface === "modal") {
        const combined = [titleText, description].filter(Boolean).join("\n");
        return [
          buildAlertBlock(
            clampMrkdwn(combined, ALERT_TEXT_CAP, "Alert", "text", context),
            tone,
          ),
        ];
      }
      warn(
        context,
        "fallback",
        "Alert",
        "Alert was rendered with message-surface fallback blocks.",
      );
      return [
        ...buildAlertFallback(
          clampMrkdwn(
            titleText,
            CONTEXT_TEXT_CAP - ALERT_FALLBACK_TITLE_MARKUP_LENGTH,
            "Alert",
            "title",
            context,
          ),
          clampMrkdwn(
            description,
            SECTION_TEXT_CAP,
            "Alert",
            "description",
            context,
          ),
          tone,
        ),
      ];
    }
    case "Card":
      return convertCard(element, context, depth);
    case "Carousel":
      return convertCarousel(element, context, depth);
    case "Col":
    case "Box":
      return convertSequence(element.children, context, depth + 1);
    case "Row":
      return (
        contextRow(element, context) ??
        convertSequence(element.children, context, depth + 1)
      );
    case "Spacer":
    case "Icon":
      return [];
    case "Table":
      return convertTable(element, context);
    case "Markdown": {
      const value = asString(props["value"]);
      const escaped =
        !context.markdownExhausted &&
        context.markdownCharacters + value.length <= MARKDOWN_TEXT_BUDGET
          ? escapeMarkdown(value)
          : undefined;
      if (
        escaped !== undefined &&
        context.markdownCharacters + escaped.length <= MARKDOWN_TEXT_BUDGET
      ) {
        context.markdownCharacters += escaped.length;
        return [{ type: "markdown", text: escaped }];
      }
      context.markdownExhausted = true;
      warn(
        context,
        "fallback",
        "Markdown",
        `The ${MARKDOWN_TEXT_BUDGET}-character markdown budget was exceeded.`,
      );
      return [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: clampMrkdwn(
              value,
              SECTION_TEXT_CAP,
              "Markdown",
              "fallback text",
              context,
            ),
          },
        },
      ];
    }
    case "Chart":
      warn(
        context,
        "dropped",
        "Chart",
        "Chart was replaced by a Slack omission note.",
      );
      return [
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: "Chart omitted on Slack." }],
        },
      ];
    case "ListView":
      return convertListView(element, context, depth);
    case "ListViewItem":
      return [convertListItem(element, context, depth)];
    case "Tabs": {
      const panels = normalizedList(element.children);
      const { items: given, truncated } = copyBounded(
        Array.isArray(props["tabs"]) ? props["tabs"] : [],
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
        escapedSection(`*${escapeMrkdwn(label)}*`, "Tabs", context),
        ...(panels[index] !== undefined
          ? convertSequence(panels[index], context, depth + 1)
          : []),
      ]);
    }
    case "Steps": {
      const { items: raw, truncated } = copyBounded(
        Array.isArray(props["steps"]) ? props["steps"] : [],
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
      return steps.map((step, index) =>
        escapedSection(
          `*${index + 1}. ${escapeMrkdwn(step.title)}*${step.detail !== undefined ? `\n${escapeMrkdwn(step.detail)}` : ""}`,
          "Steps",
          context,
        ),
      );
    }
    case "Timeline": {
      const { items: raw, truncated } = copyBounded(
        Array.isArray(props["items"]) ? props["items"] : [],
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
      return items.map((item) =>
        escapedSection(
          [
            ...(item.time !== undefined
              ? [`*${escapeMrkdwn(item.time)}*`]
              : []),
            escapeMrkdwn(item.title),
            ...(item.detail !== undefined ? [escapeMrkdwn(item.detail)] : []),
          ].join("\n"),
          "Timeline",
          context,
        ),
      );
    }
    case "Citation": {
      const href = linkHref(props["url"]);
      const target =
        href === undefined
          ? undefined
          : escapeMrkdwnEntities(href).replace(/\|/g, "%7C");
      const linked =
        target !== undefined && target.length + 3 < SECTION_TEXT_CAP;
      const title = clampEscapedMrkdwn(
        escapeMrkdwn(asTextValue(props["title"])),
        SECTION_TEXT_CAP - (linked ? target.length + 3 : 0),
        "Citation",
        "title",
        context,
      );
      const head = linked ? `<${target}|${title}>` : title;
      const room = SECTION_TEXT_CAP - head.length - 1;
      const snippetText = asTextValue(props["snippet"]);
      const quoted = snippetText ? escapeMrkdwn(snippetText) : undefined;
      if (quoted !== undefined && room <= 0)
        warn(
          context,
          "dropped",
          "Citation",
          "snippet did not fit beside the title.",
        );
      const snippet =
        quoted !== undefined && room > 0
          ? clampEscapedMrkdwn(quoted, room, "Citation", "snippet", context)
          : undefined;
      const sourceText = asTextValue(props["source"]);
      const source =
        sourceText ||
        (props["source"] === "" || !href ? undefined : linkHost(href));
      return [
        escapedSection(
          snippet !== undefined ? `${head}\n${snippet}` : head,
          "Citation",
          context,
        ),
        ...(source !== undefined
          ? [
              {
                type: "context" as const,
                elements: [
                  {
                    type: "mrkdwn" as const,
                    text: clampEscapedMrkdwn(
                      escapeMrkdwn(source),
                      CONTEXT_TEXT_CAP,
                      "Citation",
                      "source",
                      context,
                    ),
                  },
                ],
              },
            ]
          : []),
      ];
    }
    case "Diagram": {
      // A fence inside the source would close the code block early, so a zero-width space splits it.
      const code = clampEscapedMrkdwn(
        escapeMrkdwn(asString(props["code"])).replace(
          /``(?=`)/g,
          `\`\`${String.fromCharCode(0x200b)}`,
        ),
        SECTION_TEXT_CAP - 8,
        "Diagram",
        "code",
        context,
      );
      const title = asTextValue(props["title"]);
      return [
        escapedSection(`\`\`\`\n${code}\n\`\`\``, "Diagram", context),
        ...(title
          ? [
              {
                type: "context" as const,
                elements: [
                  {
                    type: "mrkdwn" as const,
                    text: clampEscapedMrkdwn(
                      escapeMrkdwn(title),
                      CONTEXT_TEXT_CAP,
                      "Diagram",
                      "title",
                      context,
                    ),
                  },
                ],
              },
            ]
          : []),
      ];
    }
    case "Map": {
      const { items: raw, truncated } = copyBounded(
        Array.isArray(props["places"]) ? props["places"] : [],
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
      return places.map((place) =>
        escapedSection(
          `<${escapeMrkdwnEntities(placeHref(place))}|${clampEscapedMrkdwn(escapeMrkdwn(place.label), PLACE_LABEL_CAP, "Map", "label", context)}>${place.detail !== undefined ? `\n${clampEscapedMrkdwn(escapeMrkdwn(place.detail), PLACE_DETAIL_CAP, "Map", "detail", context)}` : ""}`,
          "Map",
          context,
        ),
      );
    }
    case "Form":
      return [
        ...convertFormChildren(element, context, depth),
        {
          type: "actions",
          elements: [
            buttonElement("Submit", "primary", element.action, "Form", context),
          ],
        },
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
};

function convertSequence(
  node: NormalizedUINode | undefined,
  context: ConversionContext,
  depth: number,
): SlackBlock[] {
  if (node === undefined || node === null || depth > MAX_TRAVERSAL_DEPTH) {
    return [];
  }
  const nodes = Array.isArray(node) ? node : [node];
  const blocks: SlackBlock[] = [];
  for (let index = 0; index < nodes.length;) {
    const current = nodes[index];
    if (current === undefined || current === null) {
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
      blocks.push(...convertFacts(facts, context));
      continue;
    }
    if (isElement(current) && INTERACTIVE_TYPES.has(current.type)) {
      const { run: controls, next } = takeRun(nodes, index, (candidate) =>
        INTERACTIVE_TYPES.has(candidate.type),
      );
      index = next;
      blocks.push(...convertActions(controls, context));
      continue;
    }
    if (typeof current === "string" || typeof current === "number") {
      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: clampMrkdwn(
            String(current),
            SECTION_TEXT_CAP,
            "Text",
            "value",
            context,
          ),
        },
      });
    } else if (Array.isArray(current)) {
      blocks.push(...convertSequence(current, context, depth + 1));
    } else {
      blocks.push(
        ...convertElement(current as NormalizedUIElement, context, depth + 1),
      );
    }
    index += 1;
  }
  return blocks;
}

/** Converts a generative-UI tree into Slack Block Kit JSON and downgrade warnings. */
export function toSlackBlocks(
  node: unknown,
  options?: ToSlackBlocksOptions,
): SlackBlocksResult {
  const surface = options?.surface === "modal" ? "modal" : "message";
  const context: ConversionContext = {
    blockCap: surface === "modal" ? MODAL_BLOCK_CAP : MESSAGE_BLOCK_CAP,
    surface,
    warnings: [],
    omittedPasswordNames: new Set(),
    widePayloadKeys: new WeakMap(),
    fieldBlockIdSequence: 0,
    dateTimePairSequence: 0,
    markdownCharacters: 0,
    markdownExhausted: false,
    dataTableCharacters: 0,
    inForm: false,
  };
  try {
    const bounded = boundSpec(node, (reason) =>
      warn(context, "clamped", "Root", clampReasonDetail(reason)),
    );
    const { root } = normalizeSpec(bounded as never);
    collectOmittedPasswordNames(root, context.omittedPasswordNames);
    const converted = convertSequence(root, context, 0);
    if (converted.length <= context.blockCap) {
      return { blocks: converted, warnings: context.warnings };
    }
    const kept = converted.slice(0, context.blockCap - 1);
    const omitted = converted.length - kept.length;
    warn(
      context,
      "clamped",
      "Root",
      `${omitted} ${omitted === 1 ? "block was" : "blocks were"} omitted.`,
    );
    return {
      blocks: [...kept, buildBlockBudgetNote(omitted)],
      warnings: context.warnings,
    };
  } catch {
    return {
      blocks: [],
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
