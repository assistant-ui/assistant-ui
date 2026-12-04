/** @vitest-environment jsdom */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAui } from "@assistant-ui/store";
import {
  AssistantRuntimeProvider,
  MessageByIndexProvider,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import {
  SimpleTextAttachmentAdapter,
  type AttachmentAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/core";
import { ComposerPrimitiveAddAttachment } from "./ComposerAddAttachment";

const messages: ThreadMessageLike[] = [
  { id: "m1", role: "user", content: "original" },
];

const Chat = ({
  attachments,
  children,
}: {
  attachments?: AttachmentAdapter;
  children: ReactNode;
}) => {
  const runtime = useExternalStoreRuntime<ThreadMessageLike>({
    messages,
    convertMessage: (message) => message,
    onNew: async () => {},
    onEdit: async () => {},
    ...(attachments && { adapters: { attachments } }),
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
};

const AddButton = () => (
  <ComposerPrimitiveAddAttachment>attach</ComposerPrimitiveAddAttachment>
);

const attachButton = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "attach" });

const filePicker = () =>
  document.body.querySelector<HTMLInputElement>('input[type="file"]');

afterEach(() => {
  cleanup();
  document.body.querySelectorAll('input[type="file"]').forEach((input) => {
    input.remove();
  });
  vi.restoreAllMocks();
});

describe("ComposerPrimitiveAddAttachment attachments capability", () => {
  it("stays disabled and opens no file picker without an attachment adapter", () => {
    const openPicker = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => {});
    render(
      <Chat>
        <AddButton />
      </Chat>,
    );

    expect(attachButton().disabled).toBe(true);
    fireEvent.click(attachButton());
    expect(filePicker()).toBeNull();
    expect(openPicker).not.toHaveBeenCalled();
  });

  it("is enabled with an attachment adapter and opens a picker with its accept filter", () => {
    const openPicker = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => {});
    const adapter = new SimpleTextAttachmentAdapter();
    render(
      <Chat attachments={adapter}>
        <AddButton />
      </Chat>,
    );

    expect(attachButton().disabled).toBe(false);
    fireEvent.click(attachButton());
    expect(filePicker()?.accept).toBe(adapter.accept);
    expect(openPicker).toHaveBeenCalledOnce();
  });

  it("enables when an attachment adapter is configured after mount", async () => {
    const openPicker = vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => {});
    const view = render(
      <Chat>
        <AddButton />
      </Chat>,
    );
    expect(attachButton().disabled).toBe(true);

    view.rerender(
      <Chat attachments={new SimpleTextAttachmentAdapter()}>
        <AddButton />
      </Chat>,
    );
    await waitFor(() => expect(attachButton().disabled).toBe(false));

    fireEvent.click(attachButton());
    expect(filePicker()).not.toBeNull();
    expect(openPicker).toHaveBeenCalledOnce();
  });

  it("stays disabled in a message's edit composer until editing starts", async () => {
    vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    let beginEdit!: () => void;
    const CaptureBeginEdit = () => {
      const aui = useAui();
      beginEdit = () => aui.composer.beginEdit();
      return null;
    };
    render(
      <Chat attachments={new SimpleTextAttachmentAdapter()}>
        <MessageByIndexProvider index={0}>
          <CaptureBeginEdit />
          <AddButton />
        </MessageByIndexProvider>
      </Chat>,
    );

    expect(attachButton().disabled).toBe(true);
    fireEvent.click(attachButton());
    expect(filePicker()).toBeNull();

    act(() => beginEdit());
    await waitFor(() => expect(attachButton().disabled).toBe(false));
    fireEvent.click(attachButton());
    expect(filePicker()).not.toBeNull();
  });
});
