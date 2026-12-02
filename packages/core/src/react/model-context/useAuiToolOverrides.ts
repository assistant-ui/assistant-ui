import { useEffect, useInsertionEffect, useRef } from "react";
import { useAui } from "@assistant-ui/store";
import type { Tool } from "assistant-stream";

type AuiToolOverride<
  TArgs extends Record<string, unknown> = Record<string, unknown>,
  TResult = unknown,
> = Partial<Tool<TArgs, TResult>>;

type AuiToolOverrides = Record<string, AuiToolOverride<any, any>>;

/**
 * Overrides toolkit entries for the current assistant scope.
 *
 * This is intended for dynamic local-state tools whose model-facing contract is
 * declared in a `"use generative"` toolkit file with `execute: stubTool()`, but
 * whose actual executor must close over React state in the mounted component.
 * Keep the override keys stable after mount; dynamic key addition/removal is not
 * currently observed.
 * Overrides are registered at priority 1000, above toolkit defaults, and merge
 * field by field over the toolkit entry with the same name: an override that
 * sets only `execute` or only `disabled` keeps the entry's other fields. Only one
 * mounted override provider may define a given tool name at a time.
 *
 * Setting `disabled: true` hides a tool the client uploads to the model. It
 * cannot hide a tool whose schema your server already holds from a compiled
 * toolkit, because the server advertises it regardless. A call to a disabled
 * frontend tool gets the error result `Tool "name" is disabled.` and does not
 * run.
 *
 * @example
 * ```tsx
 * function TaskBoardTools({ setTasks }: { setTasks: (tasks: string[]) => void }) {
 *   useAuiToolOverrides({
 *     manage_tasks: {
 *       execute: async ({ action, title }) => {
 *         // close over setTasks, then return a payload for the model
 *       },
 *     },
 *   });
 *   return null;
 * }
 * ```
 *
 * @deprecated Experimental since 2026-06-03. Not scheduled for removal; the API may change in any release.
 */
export function useAuiToolOverrides(overrides: AuiToolOverrides): void {
  const aui = useAui();
  const overridesRef = useRef(overrides);
  useInsertionEffect(() => {
    overridesRef.current = overrides;
  }, [overrides]);

  useEffect(() => {
    return aui.modelContext.register({
      getModelContext: () => ({
        priority: 1000,
        tools: overridesRef.current as Record<string, Tool<any, any>>,
      }),
    });
  }, [aui]);
}
