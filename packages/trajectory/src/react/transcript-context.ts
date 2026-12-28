"use client";

import { createContext, useContext } from "react";
import type { SubagentNode } from "../tree/nodes.ts";

/**
 * A step the transcript draws with its generic view, for its host to notice
 * what it has no view for: a tool it doesn't know (`tool`), a tool output it
 * shows as raw JSON (`output`), or a system row that is raw markup (`system`,
 * named by its tag). Each kind and name is reported once per transcript.
 */
export interface TrajectoryFallback {
  kind: "tool" | "output" | "system";
  name: string;
  action_id?: string;
  step_id?: number;
}

export interface TranscriptContextValue {
  /** Says a generic view drew something (TrajectoryFallback), once per kind and name per transcript. */
  fallback: (fallback: TrajectoryFallback) => void;
  /** The subagents each call started, by the call's id. */
  subagents: ReadonlyMap<string, SubagentNode[]>;
  /** The calls the tree holds: a notification points back at one only when it is here (a page may hold some steps). */
  calls: ReadonlySet<string>;
  /** The element that scrolls: a response stays inside it. */
  scroller: HTMLDivElement | null;
}

export const TranscriptContext = createContext<TranscriptContextValue | null>(
  null,
);

export const useTranscript = () => {
  const value = useContext(TranscriptContext);
  if (!value) {
    throw new Error(
      "TrajectoryTranscript parts render inside TrajectoryTranscript",
    );
  }
  return value;
};
