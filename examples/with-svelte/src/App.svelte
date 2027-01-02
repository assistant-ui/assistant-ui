<script lang="ts">
  import {
    composerCancel,
    composerInput,
    composerSend,
    threadList,
    threadListNew,
    threadMessages,
    threadScrollToBottom,
    threadViewport,
    useAuiState,
  } from "@assistant-ui/svelte";
  import {
    ArrowDownIcon,
    ArrowUpIcon,
    PlusIcon,
    SquareIcon,
  } from "@lucide/svelte";
  import Message from "./Message.svelte";
  import Suggestion from "./Suggestion.svelte";
  import ThreadItem from "./ThreadItem.svelte";

  const messages = threadMessages();
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const suggestions = useAuiState((s) => s.suggestions.suggestions);
  const input = composerInput();
  const send = composerSend();
  const cancel = composerCancel();
  const viewport = threadViewport();
  const scrollDown = threadScrollToBottom({ viewport });
  const threads = threadList();
  const newThread = threadListNew();
</script>

<div class="bg-background flex h-full">
  <aside
    class="border-border/60 flex w-64 shrink-0 flex-col gap-2 border-r p-3"
  >
    <button
      {...newThread.props}
      class="border-border/60 hover:bg-muted flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors"
    >
      <PlusIcon class="size-4" /> New chat
    </button>
    <div class="flex flex-col gap-1 overflow-y-auto">
      {#each threads.ids as _, index}
        <ThreadItem item={threads.item(index)} />
      {/each}
    </div>
  </aside>
  <div class="flex min-w-0 flex-1 flex-col">
    <div
      {@attach viewport.attach}
      class="relative flex flex-1 flex-col overflow-x-auto overflow-y-scroll scroll-smooth"
    >
      <div class="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-12">
        {#if messages.items.length === 0}
          <div
            class="flex flex-1 flex-col items-center justify-center gap-6 pb-24"
          >
            <h1 class="text-2xl font-semibold">How can I help you today?</h1>
            <div class="flex flex-wrap items-center justify-center gap-2 px-4">
              {#each suggestions.current as suggestion, index}
                <Suggestion {suggestion} {index} />
              {/each}
            </div>
          </div>
        {/if}
        <ol class="mb-4 flex flex-col gap-y-6 empty:hidden">
          {#each messages.items as message, index}
            <Message {message} item={messages.item(index)} />
          {/each}
          {#if isRunning.current}
            <li class="text-foreground px-2 leading-relaxed">
              <span class="animate-pulse">…</span>
            </li>
          {/if}
        </ol>
        <button
          {...scrollDown.props}
          class="border-border/60 bg-background sticky bottom-2 z-10 mx-auto rounded-full border p-2 shadow-sm transition-[opacity,visibility] disabled:invisible disabled:opacity-0"
          aria-label="Scroll to bottom"
        >
          <ArrowDownIcon class="size-4" />
        </button>
      </div>
    </div>
    <div class="mx-auto w-full max-w-2xl px-4 pb-4">
      <div
        class="border-border/60 focus-within:border-border flex w-full flex-col gap-2 rounded-2xl border p-2.5 shadow-[0_4px_16px_-8px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.04)] transition-[border-color,box-shadow] focus-within:shadow-[0_6px_24px_-8px_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.05)]"
      >
        <textarea
          {...input.props}
          class="caret-primary placeholder:text-muted-foreground/80 max-h-32 min-h-10 w-full resize-none bg-transparent px-2.5 py-1 text-base outline-none"
          placeholder="Send a message..."
          name="message"
          rows="1"
        ></textarea>
        <div class="flex items-center justify-end">
          {#if !isRunning.current}
            <button
              {...send.props}
              class="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-full transition-opacity disabled:opacity-50"
              aria-label="Send"
            >
              <ArrowUpIcon class="size-4.5" />
            </button>
          {:else}
            <button
              {...cancel.props}
              class="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-full"
              aria-label="Stop"
            >
              <SquareIcon class="size-3.5 fill-current" />
            </button>
          {/if}
        </div>
      </div>
    </div>
  </div>
</div>
