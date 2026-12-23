import { warn, type ConversionContext } from "./conversionContext";
import type { FieldMapping } from "./types";

export const SLACK_BLOCK_ID_CAP = 255;

export const serializeFieldBlockId = (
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

export const fieldBlockId = (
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
