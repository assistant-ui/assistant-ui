"use client";

import { useMemo, type ReactNode } from "react";
import {
  AssistantRuntimeProvider,
  SimpleImageAttachmentAdapter,
} from "@assistant-ui/react";
import {
  CHAT_IMAGE_TYPES,
  UNSUPPORTED_DOCS_FILE_MESSAGE,
} from "@/lib/chat-attachments";
import { feedbackAdapter } from "@/lib/feedback-adapter";
import { AttachmentErrorToast } from "./attachments";
import { useDocsChatRuntime } from "./chat-runtime";
import {
  AssistantAnalyticsTracker,
  AssistantPageContext,
} from "./assistant-analytics";

export function DocsAssistantRuntimeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const adapters = useMemo(() => {
    const attachments = new SimpleImageAttachmentAdapter();
    attachments.accept = CHAT_IMAGE_TYPES.join(",");
    return { feedback: feedbackAdapter, attachments };
  }, []);

  // No automatic sending: the docs assistant has no browser tools, and the
  // server finishes every answer, so a reply never waits on the client.
  const runtime = useDocsChatRuntime({
    api: "/api/doc/chat",
    adapters,
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <AssistantAnalyticsTracker />
      <AssistantPageContext />
      <AttachmentErrorToast unsupported={UNSUPPORTED_DOCS_FILE_MESSAGE} />
      {children}
    </AssistantRuntimeProvider>
  );
}
