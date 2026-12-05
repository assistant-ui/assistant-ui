/** @vitest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Attachment, CompleteAttachment } from "../../../types/attachment";

const mocks = vi.hoisted(() => ({
  role: "user" as "user" | "assistant",
  attachments: undefined as CompleteAttachment[] | undefined,
  aui: {
    message: {
      attachment: ({ index }: { index: number }) => ({
        getState: () => mocks.attachments?.[index],
      }),
    },
  },
}));

vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAui: () => mocks.aui,
  useAuiState: (selector: (state: unknown) => unknown) =>
    selector({
      message: {
        role: mocks.role,
        attachments: mocks.attachments,
      },
    }),
  RenderChildrenWithAccessor: ({
    getItemState,
    children,
  }: {
    getItemState: (aui: typeof mocks.aui) => CompleteAttachment;
    children: (getItem: () => CompleteAttachment) => ReactNode;
  }) => children(() => getItemState(mocks.aui)),
}));

vi.mock(
  "../../providers/AttachmentByIndexProvider",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../../providers/AttachmentByIndexProvider")
    >()),
    MessageAttachmentByIndexProvider: ({ children }: { children: ReactNode }) =>
      children,
  }),
);

import { MessagePrimitiveAttachments } from "./MessageAttachments";

const attachment = (id: string): CompleteAttachment => ({
  id,
  type: "file",
  name: `${id}.txt`,
  status: { type: "complete" },
  content: [],
});

const StatefulAttachment = ({ attachment }: { attachment: Attachment }) => {
  const [initialName] = useState(attachment.name);
  return <span>{initialName}</span>;
};

describe("MessagePrimitiveAttachments", () => {
  it("treats missing user message attachments as empty", () => {
    mocks.role = "user";
    mocks.attachments = undefined;

    const view = render(
      <MessagePrimitiveAttachments>{() => null}</MessagePrimitiveAttachments>,
    );

    expect(view.container.childElementCount).toBe(0);
  });

  it.each(["first-file", "second-file"])(
    "keeps the remaining row when the removed attachment has id %s",
    (firstId) => {
      mocks.role = "user";
      mocks.attachments = [
        { ...attachment("first-file"), id: firstId },
        attachment("second-file"),
      ];

      const view = render(
        <MessagePrimitiveAttachments>
          {({ attachment }) => <StatefulAttachment attachment={attachment} />}
        </MessagePrimitiveAttachments>,
      );

      mocks.attachments = [mocks.attachments[1]!];
      view.rerender(
        <MessagePrimitiveAttachments>
          {({ attachment }) => <StatefulAttachment attachment={attachment} />}
        </MessagePrimitiveAttachments>,
      );

      expect(screen.queryByText("second-file.txt")).not.toBeNull();
      expect(screen.queryByText("first-file.txt")).toBeNull();
    },
  );

  it("keeps duplicate attachment rows mounted when a sibling is removed and the rest reordered", () => {
    mocks.attachments = ["first", "second", "third"].map((name) => ({
      ...attachment("shared"),
      name,
    }));
    const rows = () => (
      <MessagePrimitiveAttachments>
        {({ attachment }) => <StatefulAttachment attachment={attachment} />}
      </MessagePrimitiveAttachments>
    );
    const view = render(rows());
    const second = view.getByText("second");
    const third = view.getByText("third");
    mocks.attachments = [mocks.attachments[2]!, mocks.attachments[1]!];
    view.rerender(rows());
    expect(view.container.childElementCount).toBe(2);
    expect(view.container.firstElementChild).toBe(third);
    expect(view.container.lastElementChild).toBe(second);
  });

  it("keeps component state with attachments when they are reordered", () => {
    mocks.role = "user";
    mocks.attachments = [attachment("first-file"), attachment("second-file")];

    const view = render(
      <MessagePrimitiveAttachments>
        {({ attachment }) => <StatefulAttachment attachment={attachment} />}
      </MessagePrimitiveAttachments>,
    );

    mocks.attachments = [mocks.attachments[1]!, mocks.attachments[0]!];
    view.rerender(
      <MessagePrimitiveAttachments>
        {({ attachment }) => <StatefulAttachment attachment={attachment} />}
      </MessagePrimitiveAttachments>,
    );

    expect(view.container.textContent).toBe("second-file.txtfirst-file.txt");
  });
});
