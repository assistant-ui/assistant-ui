"use client";

import { useEffect, useState } from "react";
import { DraftRestore } from "@/components/assistant-ui/elements/draft-restore";

export function DraftRestoreLive() {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!dismissed) return;
    const id = setTimeout(() => setDismissed(false), 1800);
    return () => clearTimeout(id);
  }, [dismissed]);

  if (dismissed) return <div className="h-[3.25rem] w-full max-w-sm" />;

  return (
    <DraftRestore
      draft="Add a regression test for draft restore across thread switches"
      savedAt="2 minutes ago"
      onRestore={() => setDismissed(true)}
      onDiscard={() => setDismissed(true)}
    />
  );
}
const noop = () => {};
export function DraftRestoreLongDraft() {
  return (
    <DraftRestore
      draft="Can you go through the failing checkout tests on the release branch, figure out which ones broke after the payment provider migration, and propose a fix for each one before Thursday's cut?"
      savedAt="yesterday"
      onRestore={noop}
      onDiscard={noop}
    />
  );
}

export function DraftRestoreMultiLine() {
  return (
    <DraftRestore
      draft={
        "Steps to reproduce:\n1. Open a thread\n2. Switch to another thread\n3. Come back"
      }
      savedAt="just now"
      onRestore={noop}
      onDiscard={noop}
    />
  );
}
