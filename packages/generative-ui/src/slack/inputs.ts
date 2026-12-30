import { asFiniteNumber, asString } from "../convert/readers";
import type { NormalizedUIElement } from "../ir";
import { asActionId } from "./button";
import { INPUT_LABEL_CAP, PLACEHOLDER_TEXT_CAP } from "./constants";
import { warn, type ConversionContext } from "./conversionContext";
import { fieldBlockId } from "./fieldBlockId";
import { clampText, plainText } from "./text";
import type { SlackBlock } from "./types";

/** Slack requires a label of at least one character on an input block, and the vocabulary leaves `label` optional. */
const inputLabel = (
  { type, props }: NormalizedUIElement,
  context: ConversionContext,
): string =>
  clampText(
    asString(props["label"]) ||
      asString(props["placeholder"]) ||
      asString(props["name"]) ||
      type,
    INPUT_LABEL_CAP,
    type,
    "label",
    context,
  );

export const convertSlider = (
  element: NormalizedUIElement,
  context: ConversionContext,
): SlackBlock[] => {
  const { props } = element;
  const label = inputLabel(element, context);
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
        is_decimal_allowed: [step, min, max, defaultValue].some(
          (value) => value !== undefined && !Number.isInteger(value),
        ),
        ...(min !== undefined ? { min_value: String(min) } : {}),
        ...(max !== undefined ? { max_value: String(max) } : {}),
        ...(defaultValue !== undefined
          ? { initial_value: String(defaultValue) }
          : {}),
      },
    } as unknown as SlackBlock,
  ];
};

export const convertInput = (
  element: NormalizedUIElement,
  context: ConversionContext,
): SlackBlock[] => {
  const { props } = element;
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
  const label = inputLabel(element, context);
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
      warn(context, "dropped", "Input", `${key} cannot be expressed by Slack.`);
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
};
