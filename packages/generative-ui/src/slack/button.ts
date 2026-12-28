import { MAX_TRAVERSAL_DEPTH } from "../convert/boundSpec";
import { isElement } from "../convert/isElement";
import { isRecord } from "../convert/readers";
import type { NormalizedUINode } from "../ir";
import {
  ACTION_ID_CAP,
  BUTTON_VALUE_CAP,
  INTERACTIVE_TEXT_CAP,
} from "./constants";
import { warn, type ConversionContext } from "./conversionContext";
import { clampText, plainText } from "./text";
import type { SlackButtonElement } from "./types";

export const asActionId = (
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

export const collectOmittedPasswordNames = (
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

export const buttonElement = (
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
