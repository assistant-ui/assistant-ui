import { afterEach, expect, it, vi } from "vitest";
import { createCopyFeedbackSession } from "./copy-feedback-session";

const copyOptions = () => ({
  message: { getCopyText: () => "message", setIsCopied: vi.fn() },
  composer: { isEditing: false, text: "" },
  copyToClipboard: vi.fn(),
  copiedDuration: 300,
});

afterEach(() => {
  vi.useRealTimers();
});

it("extends the feedback window from the last successful write", async () => {
  vi.useFakeTimers();
  const session = createCopyFeedbackSession(() => "a");
  const options = copyOptions();
  session.copy(options);
  expect(options.copyToClipboard).toHaveBeenCalledWith("message");
  await Promise.resolve();
  vi.advanceTimersByTime(200);
  session.copy({ ...options, composer: { isEditing: true, text: "draft" } });
  expect(options.copyToClipboard).toHaveBeenCalledWith("draft");
  await Promise.resolve();

  vi.advanceTimersByTime(299);
  expect(options.message.setIsCopied).toHaveBeenLastCalledWith(true);
  vi.advanceTimersByTime(1);
  expect(options.message.setIsCopied).toHaveBeenLastCalledWith(false);
});

it("ignores an earlier write that resolves during the latest copy's feedback window", async () => {
  vi.useFakeTimers();
  const session = createCopyFeedbackSession(() => "a");
  const options = copyOptions();
  const first = Promise.withResolvers<void>();
  const second = Promise.withResolvers<void>();
  session.copy({ ...options, copyToClipboard: () => first.promise });
  session.copy({ ...options, copyToClipboard: () => second.promise });

  second.resolve();
  await second.promise;
  expect(options.message.setIsCopied).toHaveBeenLastCalledWith(true);
  vi.advanceTimersByTime(200);
  first.resolve();
  await first.promise;
  vi.advanceTimersByTime(100);

  expect(options.message.setIsCopied.mock.calls).toEqual([[true], [false]]);
});

it("shows feedback for an earlier write after a newer write rejects", async () => {
  vi.useFakeTimers();
  const session = createCopyFeedbackSession(() => "a");
  const options = copyOptions();
  const first = Promise.withResolvers<void>();
  session.copy({ ...options, copyToClipboard: () => first.promise });
  session.copy({
    ...options,
    copyToClipboard: () => Promise.reject(new Error("denied")),
  });

  first.resolve();
  await first.promise;
  expect(options.message.setIsCopied).toHaveBeenLastCalledWith(true);
  vi.advanceTimersByTime(300);
  expect(options.message.setIsCopied).toHaveBeenLastCalledWith(false);
});

it("shows feedback while a newer write is pending and extends it when that write succeeds", async () => {
  vi.useFakeTimers();
  const session = createCopyFeedbackSession(() => "a");
  const options = copyOptions();
  const first = Promise.withResolvers<void>();
  const second = Promise.withResolvers<void>();
  session.copy({ ...options, copyToClipboard: () => first.promise });
  session.copy({ ...options, copyToClipboard: () => second.promise });

  first.resolve();
  await first.promise;
  expect(options.message.setIsCopied).toHaveBeenLastCalledWith(true);
  vi.advanceTimersByTime(200);
  second.resolve();
  await second.promise;
  vi.advanceTimersByTime(299);
  expect(options.message.setIsCopied).toHaveBeenLastCalledWith(true);
  vi.advanceTimersByTime(1);
  expect(options.message.setIsCopied).toHaveBeenLastCalledWith(false);
});

it("leaves the clipboard alone when the edit draft is empty", () => {
  const session = createCopyFeedbackSession(() => "a");
  const options = copyOptions();
  session.copy({ ...options, composer: { isEditing: true, text: "" } });
  expect(options.copyToClipboard).not.toHaveBeenCalled();
});

it("ignores a pending write after the message id changes", async () => {
  vi.useFakeTimers();
  let id = "a";
  const session = createCopyFeedbackSession(() => id);
  const old = copyOptions();
  const current = copyOptions();
  const pending = Promise.withResolvers<void>();
  session.copy({ ...old, copyToClipboard: () => pending.promise });
  id = "b";
  pending.resolve();
  await pending.promise;
  session.copy(current);
  await Promise.resolve();
  vi.runAllTimers();

  expect(old.message.setIsCopied).not.toHaveBeenCalled();
  expect(current.message.setIsCopied.mock.calls).toEqual([[true], [false]]);
});

it("clears active feedback on disposal and ignores a later completion", async () => {
  vi.useFakeTimers();
  const session = createCopyFeedbackSession(() => "a");
  const options = copyOptions();
  session.copy(options);
  await Promise.resolve();
  const pending = Promise.withResolvers<void>();
  session.copy({ ...options, copyToClipboard: () => pending.promise });

  session.dispose();
  expect(options.message.setIsCopied).toHaveBeenLastCalledWith(false);
  pending.resolve();
  await pending.promise;
  expect(vi.getTimerCount()).toBe(0);
  expect(options.message.setIsCopied.mock.calls).toEqual([[true], [false]]);
});

it.each([
  [
    "throws",
    () => {
      throw new Error("denied");
    },
  ],
  ["rejects", () => Promise.reject(new Error("denied"))],
] as const)("skips feedback when the writer %s", async (_, copyToClipboard) => {
  vi.useFakeTimers();
  const session = createCopyFeedbackSession(() => "a");
  const options = copyOptions();
  session.copy({ ...options, copyToClipboard });
  await Promise.resolve();

  expect(options.message.setIsCopied).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
