import { diffWordsWithSpace } from "diff";
import type { ParsedLine } from "./types";

export type StyledDiffSegment = {
  text: string;
  changed: boolean;
};

const getRunEnd = (
  lines: ParsedLine[],
  startIndex: number,
  type: "add" | "del",
  hunkIndex: ParsedLine["hunkIndex"],
) => {
  let index = startIndex;
  let line = lines[index];
  while (line?.type === type && line.hunkIndex === hunkIndex) {
    index++;
    line = lines[index];
  }
  return index;
};

export const buildLinePairMap = (lines: ParsedLine[]) => {
  const pairMap = new Map<ParsedLine, ParsedLine>();

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (line?.type !== "del") {
      continue;
    }

    const { hunkIndex } = line;
    const delRunEnd = getRunEnd(lines, index, "del", hunkIndex);
    const addRunEnd = getRunEnd(lines, delRunEnd, "add", hunkIndex);
    const runLength = delRunEnd - index;

    if (runLength > 0 && runLength === addRunEnd - delRunEnd) {
      for (let offset = 0; offset < runLength; offset++) {
        pairMap.set(lines[index + offset]!, lines[delRunEnd + offset]!);
      }
      index = addRunEnd - 1;
      continue;
    }

    index = delRunEnd - 1;
  }

  return pairMap;
};

// Word diffing costs grow with the square of the edit count, and the lines may
// come from a model. Pairs beyond this many edits render as changed in full.
const MAX_INTRA_LINE_EDITS = 100;

export const buildIntraLineSegments = (
  delText: string,
  addText: string,
): {
  delSegments: StyledDiffSegment[];
  addSegments: StyledDiffSegment[];
} => {
  const parts = diffWordsWithSpace(delText, addText, {
    maxEditLength: MAX_INTRA_LINE_EDITS,
  });
  if (!parts) {
    return {
      delSegments: delText ? [{ text: delText, changed: true }] : [],
      addSegments: addText ? [{ text: addText, changed: true }] : [],
    };
  }

  const delSegments: StyledDiffSegment[] = [];
  const addSegments: StyledDiffSegment[] = [];

  for (const part of parts) {
    if (!part.added) {
      delSegments.push({
        text: part.value,
        changed: Boolean(part.removed),
      });
    }

    if (!part.removed) {
      addSegments.push({
        text: part.value,
        changed: Boolean(part.added),
      });
    }
  }

  return {
    delSegments,
    addSegments,
  };
};
