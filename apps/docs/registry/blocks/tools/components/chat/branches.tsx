"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { MessageBranches } from "@/components/assistant-ui/elements/message-branches";

/** Pages between the versions of a message made by regenerating or editing. */
export function Branches() {
  const aui = useAui();
  const number = useAuiState((s) => s.message.branchNumber);
  const count = useAuiState((s) => s.message.branchCount);
  if (count < 2) return null;
  return (
    <MessageBranches
      className="w-auto [&>p]:hidden"
      variants={Array.from({ length: count }, (_, i) => `Version ${i + 1}`)}
      index={number - 1}
      onIndexChange={(index) =>
        aui.message().switchToBranch({
          position: index < number - 1 ? "previous" : "next",
        })
      }
    />
  );
}
