import { copyBounded } from "../convert/copyBounded";
import {
  DATE_PATTERN,
  asString,
  asTextValue,
  isRecord,
} from "../convert/readers";
import type { NormalizedUIElement } from "../ir";
import { classifyTemporal, splitTemporalMinutes } from "../temporal";
import { asActionId, buttonElement } from "./button";
import {
  ACTIONS_ELEMENT_CAP,
  CHECKBOX_OPTION_CAP,
  INTERACTIVE_TEXT_CAP,
  OPTION_VALUE_CAP,
  PLACEHOLDER_TEXT_CAP,
  RADIO_OPTION_CAP,
  SELECT_OPTION_CAP,
} from "./constants";
import { warn, type ConversionContext } from "./conversionContext";
import {
  SLACK_BLOCK_ID_CAP,
  fieldBlockId,
  serializeFieldBlockId,
} from "./fieldBlockId";
import { clampText, plainText } from "./text";
import type {
  FieldMapping,
  SlackActionElement,
  SlackBlock,
  SlackOption,
} from "./types";

export const INTERACTIVE_TYPES = new Set([
  "Button",
  "Select",
  "DatePicker",
  "Checkbox",
  "CheckboxGroup",
  "RadioGroup",
]);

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

export const convertActions = (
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
