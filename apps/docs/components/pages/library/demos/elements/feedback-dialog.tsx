"use client";

import { useEffect, useState } from "react";
import { FeedbackDialog } from "@/components/assistant-ui/elements/feedback-dialog";

const noop = () => {};

const REASONS = [
  "Not factual",
  "Didn't follow instructions",
  "Too long",
  "Unsafe",
] as const;

const handlers = {
  onToggleReason: noop,
  onNoteChange: noop,
  onSubmit: noop,
};

export function FeedbackDialogLive() {
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => {
      setSent(false);
      setSelected([]);
      setNote("");
    }, 2600);
    return () => clearTimeout(id);
  }, [sent]);

  return (
    <FeedbackDialog
      reasons={REASONS}
      selected={selected}
      note={note}
      sent={sent}
      onToggleReason={(reason) =>
        setSelected((current) =>
          current.includes(reason)
            ? current.filter((item) => item !== reason)
            : [...current, reason],
        )
      }
      onNoteChange={setNote}
      onSubmit={() => setSent(true)}
    />
  );
}

export function FeedbackDialogFilled() {
  return (
    <FeedbackDialog
      {...handlers}
      reasons={REASONS}
      selected={["Not factual", "Too long"]}
      note="It said useThreadRuntime was removed in 0.12. It still exists."
      sent={false}
    />
  );
}

export function FeedbackDialogSent() {
  return (
    <FeedbackDialog
      {...handlers}
      reasons={REASONS}
      selected={["Not factual"]}
      note=""
      sent
    />
  );
}

export function FeedbackDialogReadOnly() {
  return (
    <FeedbackDialog
      reasons={REASONS}
      selected={["Didn't follow instructions"]}
      note="I asked for TypeScript and got JavaScript."
      sent={false}
    />
  );
}
