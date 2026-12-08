"use client";

import { useState } from "react";
import { EditMessage } from "@/components/assistant-ui/elements/edit-message";

const noop = () => {};

const handlers = {
  onValueChange: noop,
  onSave: noop,
  onCancel: noop,
  onStartEdit: noop,
};

const ORIGINAL = "Explain how the composer keeps its draft.";

export function EditMessageLive() {
  const [value, setValue] = useState(ORIGINAL);
  const [editing, setEditing] = useState(true);
  return (
    <EditMessage
      value={value}
      discardedReplies={3}
      editing={editing}
      onValueChange={setValue}
      onStartEdit={() => setEditing(true)}
      onCancel={() => {
        setValue(ORIGINAL);
        setEditing(false);
      }}
      onSave={() => setEditing(false)}
    />
  );
}

export function EditMessageSent() {
  return (
    <EditMessage
      {...handlers}
      value={ORIGINAL}
      discardedReplies={3}
      editing={false}
    />
  );
}

export function EditMessageNoReplies() {
  return (
    <EditMessage {...handlers} value={ORIGINAL} discardedReplies={0} editing />
  );
}

export function EditMessageOneReply() {
  return (
    <EditMessage
      {...handlers}
      value="Explain how the composer keeps its draft between threads."
      discardedReplies={1}
      editing
    />
  );
}

export function EditMessageLong() {
  return (
    <EditMessage
      {...handlers}
      value="Explain how the composer keeps its draft. I want to know where the text lives while I switch threads, what happens on a full page reload, whether attachments survive too, and how this behaves with a remote thread list where the thread id is only assigned after the first message."
      discardedReplies={12}
      editing
    />
  );
}
