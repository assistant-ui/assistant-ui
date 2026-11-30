/**
 * One beat of a scripted reply. The scripted model plays these in order when
 * no model key is set, writing the same stream parts a real model would.
 */
export type ScriptStep =
  | { kind: "think"; title: string; body: string }
  | { kind: "say"; text: string }
  | {
      kind: "tool";
      /** The tool's name. The UI looks its renderer up by this name. */
      tool: string;
      input: unknown;
      /** Left out for a tool the person answers in its UI (approvals, forms, choices). */
      output?: unknown;
      /** How long the call runs before its output arrives. Defaults to 900. */
      runMs?: number;
      /** Ends the call with an error instead of an output. */
      error?: string;
    };

export interface Scenario {
  /** Unique, kebab-case. */
  id: string;
  /** Short label in sentence case, shown in the prompt library and palette. */
  title: string;
  /** The whole message, as a person would type it. */
  prompt: string;
  /** A slash command that sends `prompt`, without the slash. */
  command?: string;
  /** Extra pattern matched against what the person typed. */
  match?: RegExp;
  steps: readonly ScriptStep[];
  /**
   * Plays after the person answers a tool call that has no `output` in
   * `steps`. Receives the tool's name and what the UI passed to `addResult`.
   */
  answer?: (tool: string, result: unknown) => readonly ScriptStep[];
  /** Next messages offered as pills under the reply. */
  followUps?: readonly string[];
}
