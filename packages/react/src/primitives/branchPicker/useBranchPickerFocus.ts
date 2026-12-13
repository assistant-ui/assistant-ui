"use client";

import { type MouseEvent, type RefObject, useEffect, useRef } from "react";
import { useAui, useAuiState } from "@assistant-ui/store";
import { useIsomorphicLayoutEffect } from "../../utils/useIsomorphicLayoutEffect";

type BranchPickerControl = "previous" | "next";

type PendingFocus = {
  readonly source: RefObject<HTMLButtonElement | null>;
  readonly parentId: string | null;
  readonly control: BranchPickerControl;
};

/**
 * A branch switch renders the sibling message under a new key, so the picker
 * button that switched it unmounts. The replacement message's picker claims
 * this handoff when it mounts, within the commit that replaces the source.
 */
let pendingFocus: PendingFocus | null = null;

export const useBranchPickerFocus = (control: BranchPickerControl) => {
  const aui = useAui();
  const ref = useRef<HTMLButtonElement>(null);
  const messageId = useAuiState((s) => s.message.id);

  useIsomorphicLayoutEffect(() => {
    const pending = pendingFocus;
    const button = ref.current;
    if (
      !pending ||
      !button ||
      pending.control !== control ||
      pending.parentId !== aui.message.getState().parentId
    )
      return;
    pendingFocus = null;
    const doc = button.ownerDocument;
    if (doc.activeElement && doc.activeElement !== doc.body) return;
    button.focus();
  }, []);

  useEffect(
    () => () => {
      if (pendingFocus?.source === ref) pendingFocus = null;
    },
    [messageId],
  );

  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    pendingFocus = null;
    if (event.detail !== 0) return;
    const { parentId, branchNumber, branchCount } = aui.message.getState();
    const reachesEnd =
      control === "next" ? branchNumber + 1 >= branchCount : branchNumber <= 2;
    const other = control === "next" ? "previous" : "next";
    pendingFocus = {
      source: ref,
      parentId,
      control: reachesEnd ? other : control,
    };
  };

  return { ref, onClick };
};
