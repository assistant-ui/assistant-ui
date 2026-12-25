import { copyBounded } from "../convert/copyBounded";
import { asString, isRecord } from "../convert/readers";
import type { NormalizedUIElement } from "../ir";
import { formatValue } from "../vocabulary/formatValue";
import {
  DATA_TABLE_CHAR_BUDGET,
  DATA_TABLE_COLUMN_CAP,
  DATA_TABLE_ROW_CAP,
  buildDataTableBlock,
} from "./constants";
import { warn, type ConversionContext } from "./conversionContext";
import type { SlackBlock, SlackDataTableCell } from "./types";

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

export const convertTable = (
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
