"use client";

import { useState } from "react";
import { MobileComposer } from "@/components/assistant-ui/elements/mobile-composer";

const ACTIONS = ["Summarize", "Explain code", "Write tests", "Find a bug"];
export function MobileComposerLive() {
  const [value, setValue] = useState("");
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  return (
    <MobileComposer
      value={value}
      keyboardOpen={keyboardOpen}
      running={false}
      actions={ACTIONS}
      onValueChange={setValue}
      onAction={(action) => setValue(action)}
      onAttach={() => undefined}
      onFocus={() => setKeyboardOpen(true)}
      onSend={() => {
        setValue("");
        setKeyboardOpen(false);
      }}
    />
  );
}
const noop = () => {};
const handlers = {
  onAction: noop,
  onAttach: noop,
  onValueChange: noop,
  onSend: noop,
  onStop: noop,
  onFocus: noop,
};
export function MobileComposerFocused() {
  return (
    <MobileComposer
      {...handlers}
      value=""
      keyboardOpen
      running={false}
      actions={ACTIONS}
    />
  );
}

export function MobileComposerReady() {
  return (
    <MobileComposer
      {...handlers}
      value="Why does the composer re-render?"
      keyboardOpen
      running={false}
      actions={ACTIONS}
    />
  );
}

export function MobileComposerRunning() {
  return (
    <MobileComposer
      {...handlers}
      value=""
      keyboardOpen={false}
      running
      actions={ACTIONS}
    />
  );
}

export function MobileComposerDisabled() {
  return (
    <MobileComposer
      value=""
      keyboardOpen={false}
      running={false}
      actions={ACTIONS}
    />
  );
}

export function MobileComposerLongInput() {
  return (
    <MobileComposer
      {...handlers}
      value="Find the test that covers draft restore on remote threads after a reload and tell me if it passes"
      keyboardOpen={false}
      running={false}
      actions={[
        ...ACTIONS,
        "Review my diff",
        "Draft release notes",
        "Explain this error",
      ]}
    />
  );
}
