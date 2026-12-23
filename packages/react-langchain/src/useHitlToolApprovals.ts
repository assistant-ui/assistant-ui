"use client";

import { useInsertionEffect, useMemo, useRef, useState } from "react";
import type { RespondToToolApprovalOptions } from "@assistant-ui/core";
import type { ToolApprovalBinding } from "@assistant-ui/core/internal";
import {
  decideHitlToolApproval,
  projectHitlToolApprovals,
  type HitlResponse,
  type HitlToolApprovalDecision,
  type HitlToolApprovalGate,
} from "./hitlToolApprovals";

type ApprovalBatch = {
  binding: ToolApprovalBinding | null;
  gates: readonly HitlToolApprovalGate[];
};
type HeldDecisions = {
  binding: ToolApprovalBinding | null;
  decisions: ReadonlyMap<string, HitlToolApprovalDecision>;
};

const NO_DECISIONS: ReadonlyMap<string, HitlToolApprovalDecision> = new Map();

const decisionsFor = (
  held: HeldDecisions | null,
  binding: ToolApprovalBinding | null,
) => (held?.binding === binding ? held.decisions : NO_DECISIONS);

export const useHitlToolApprovals = (
  batch: ApprovalBatch,
  bindingRef: { current: ToolApprovalBinding | null },
) => {
  useInsertionEffect(() => {
    bindingRef.current = batch.binding;
  }, [bindingRef, batch.binding]);

  const [held, setHeld] = useState<HeldDecisions | null>(null);
  const heldRef = useRef(held);
  const toolApprovals = useMemo(
    () =>
      projectHitlToolApprovals(batch.gates, decisionsFor(held, batch.binding)),
    [batch, held],
  );

  const respondToToolApproval = async (
    { binding, gates }: ApprovalBatch,
    options: RespondToToolApprovalOptions,
    send: (response: HitlResponse) => Promise<void>,
  ) => {
    bindingRef.current = binding;
    const { decisions, response } = decideHitlToolApproval(
      gates,
      decisionsFor(heldRef.current, binding),
      options,
    );
    const next = { binding, decisions };
    heldRef.current = next;
    setHeld(next);
    if (!response) return;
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
};
