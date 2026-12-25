// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useAuiState } from "@assistant-ui/store";
import { AssistantRuntimeImpl } from "../../../runtime/api/assistant-runtime";
import { ExternalStoreRuntimeCore } from "../../../runtimes/external-store/external-store-runtime-core";
import type { CompleteAttachment } from "../../../types/attachment";
import { AssistantRuntimeProvider } from "../../AssistantRuntimeProvider";
import { MessageByIdProvider } from "../../providers/MessageByIdProvider";
import {
  ComposerPrimitiveAttachmentByIndex,
  ComposerPrimitiveAttachments,
} from "../composer/ComposerAttachments";
import {
  MessagePrimitiveAttachmentByIndex,
  MessagePrimitiveAttachments,
} from "../message/MessageAttachments";

afterEach(cleanup);

const Name = () => <span>{useAuiState((s) => s.attachment.name)}</span>;
const Fallback = () => <span>fallback</span>;

it("selects components from the correct attachment scope and updates indexed overrides", async () => {
  const sent: CompleteAttachment = {
    id: "sent",
    name: "report.pdf",
    type: "document",
    status: { type: "complete" },
    content: [],
  };
  const runtime = new AssistantRuntimeImpl(
    new ExternalStoreRuntimeCore({
      messages: [
        { id: "m", role: "user" as const, content: "hi", attachments: [sent] },
      ],
      convertMessage: (message) => message,
      onNew: async () => {},
    }),
  );
  await runtime.thread.composer.addAttachment({
    type: "image",
    name: "draft.png",
    content: [],
  });
  const view = (override = Fallback) => (
    <AssistantRuntimeProvider runtime={runtime}>
      <ComposerPrimitiveAttachments components={{ Image: Name }} />
      <ComposerPrimitiveAttachmentByIndex
        index={0}
        components={{ Attachment: Fallback, Image: override }}
      />
      <MessageByIdProvider id="m">
        <MessagePrimitiveAttachments components={{ Attachment: Name }} />
        <MessagePrimitiveAttachmentByIndex
          index={0}
          components={{ Document: override }}
        />
      </MessageByIdProvider>
    </AssistantRuntimeProvider>
  );
  const { container, rerender } = render(view());
  const labels = () =>
    Array.from(container.querySelectorAll("span"), (el) => el.textContent);
  expect(labels()).toEqual(["draft.png", "fallback", "report.pdf", "fallback"]);
  rerender(view(Name));
  expect(labels()).toEqual([
    "draft.png",
    "draft.png",
    "report.pdf",
    "report.pdf",
  ]);
});
