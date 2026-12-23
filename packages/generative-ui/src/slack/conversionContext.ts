import type { SlackConversionWarning } from "./types";

export type ConversionContext = {
  readonly blockCap: number;
  readonly surface: "message" | "modal";
  readonly warnings: SlackConversionWarning[];
  readonly omittedPasswordNames: Set<string>;
  /** Key lists of the objects `exceedsButtonValueCap` met that are too wide to fit a button value, kept for the whole conversion because many buttons of a tree can hold the same object. */
  readonly widePayloadKeys: WeakMap<object, readonly string[]>;
  fieldBlockIdSequence: number;
  dateTimePairSequence: number;
  markdownCharacters: number;
  markdownExhausted: boolean;
  dataTableCharacters: number;
  inForm: boolean;
};

export const warn = (
  context: ConversionContext,
  code: SlackConversionWarning["code"],
  component: string,
  detail: string,
) => {
  context.warnings.push({ code, component, detail });
};
