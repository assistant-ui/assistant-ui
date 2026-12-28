import { expectTypeOf, it } from "vitest";
import type {
  AssistantState,
  AttachmentRuntime,
  AttachmentRuntimeState,
  AttachmentState,
  ComposerRuntime,
  ComposerRuntimeState,
  ComposerState,
  MessageRuntime,
  MessageRuntimeState,
  MessageState,
  ThreadListItemRuntime,
  ThreadListItemRuntimeState,
  ThreadListItemState,
  ThreadRuntime,
  ThreadRuntimeState,
  ThreadState,
  ThreadsState,
} from "../index";

it("names store selections with the short state types", () => {
  expectTypeOf<AssistantState["thread"]>().toEqualTypeOf<ThreadState>();
  expectTypeOf<ThreadsState["main"]>().toEqualTypeOf<ThreadState>();
  expectTypeOf<AssistantState["message"]>().toEqualTypeOf<MessageState>();
  expectTypeOf<AssistantState["composer"]>().toEqualTypeOf<ComposerState>();
  expectTypeOf<AssistantState["attachment"]>().toEqualTypeOf<AttachmentState>();
  expectTypeOf<
    AssistantState["threadListItem"]
  >().toEqualTypeOf<ThreadListItemState>();
});

it("names runtime snapshots with the explicit runtime types", () => {
  expectTypeOf<
    ThreadRuntime["getState"]
  >().returns.toEqualTypeOf<ThreadRuntimeState>();
  expectTypeOf<
    MessageRuntime["getState"]
  >().returns.toEqualTypeOf<MessageRuntimeState>();
  expectTypeOf<
    ComposerRuntime["getState"]
  >().returns.toEqualTypeOf<ComposerRuntimeState>();
  type AttachmentSnapshot = ReturnType<AttachmentRuntime["getState"]>;
  expectTypeOf<AttachmentSnapshot>().toExtend<AttachmentRuntimeState>();
  expectTypeOf<AttachmentRuntimeState>().toExtend<AttachmentSnapshot>();
  expectTypeOf<
    ThreadListItemRuntime["getState"]
  >().returns.toEqualTypeOf<ThreadListItemRuntimeState>();
});
