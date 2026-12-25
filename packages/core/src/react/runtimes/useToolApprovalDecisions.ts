"use client";

import { useInsertionEffect, useMemo, useRef, useState } from "react";
import type { ToolApprovalBinding } from "../../runtime/utils/pending-tool-calls";
import type { RespondToToolApprovalOptions } from "../../runtime/interfaces/thread-runtime-core";

type Batch<Gate> = {
  binding: ToolApprovalBinding | null;
  gates: readonly Gate[];
};

type Decisions = ReadonlyMap<
  string,
  { readonly approved: boolean; readonly reason?: string }
>;
type Held = { binding: ToolApprovalBinding | null; decisions: Decisions };
const empty: Decisions = new Map();
const decisionsFor = (held: Held | null, binding: ToolApprovalBinding | null) =>
  held?.binding === binding ? held.decisions : empty;

export function useToolApprovalDecisions<Gate, Approval, Response>(
  batch: Batch<Gate>,
  bindingRef: { current: ToolApprovalBinding | null },
  project: (gates: readonly Gate[], decisions: Decisions) => Approval,
  decide: (
    gates: readonly Gate[],
    decisions: Decisions,
    options: RespondToToolApprovalOptions,
  ) => { decisions: Decisions; response: Response | undefined },
) {
  useInsertionEffect(() => {
    bindingRef.current = batch.binding;
  }, [bindingRef, batch.binding]);

  const [held, setHeld] = useState<Held | null>(null);
  const heldRef = useRef(held);
  const toolApprovals = useMemo(
    () => project(batch.gates, decisionsFor(held, batch.binding)),
    [project, batch.gates, batch.binding, held],
  );

  const respondToToolApproval = async (
    { binding, gates }: Batch<Gate>,
    options: RespondToToolApprovalOptions,
    send: (response: Response) => Promise<void>,
  ) => {
    bindingRef.current = binding;
    const { decisions, response } = decide(
      gates,
      decisionsFor(heldRef.current, binding),
      options,
    );
    const next = { binding, decisions };
    heldRef.current = next;
    setHeld(next);
    if (response === undefined) return;
    try {
      await send(response);
    } finally {
      if (heldRef.current === next) {
        heldRef.current = null;
        setHeld(null);
      }
    }
  };

  return { toolApprovals, respondToToolApproval };
}
