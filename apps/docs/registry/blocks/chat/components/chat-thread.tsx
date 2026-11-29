"use client";

import { AuiIf, ThreadPrimitive, useAui } from "@assistant-ui/react";
import { ArrowDownIcon } from "lucide-react";
import {
  EmptyState,
  EmptyStateGreeting,
  EmptyStateSuggestion,
  EmptyStateSuggestions,
} from "@/components/assistant-ui/elements/empty-state";
import {
  ghostButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import data from "../app/chat/data.json";
import { ChatComposer } from "./chat-composer";
import { ChatMessage } from "./chat-message";

export function ChatThread() {
  return (
    <ThreadPrimitive.Root className="flex h-full flex-col">
      <ThreadPrimitive.Viewport className="flex flex-1 flex-col overflow-y-auto px-4">
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col pt-4">
          <AuiIf condition={(s) => s.thread.isEmpty}>
            <Welcome />
          </AuiIf>
          <div className="flex flex-col gap-6 pb-8 empty:hidden">
            <ThreadPrimitive.Messages>
              {() => <ChatMessage />}
            </ThreadPrimitive.Messages>
          </div>
          <ThreadPrimitive.ViewportFooter className="bg-background sticky bottom-0 mt-auto flex flex-col pb-4">
            <ThreadPrimitive.ScrollToBottom
              aria-label="Scroll to the newest message"
              className={cn(
                ghostButton,
                paper,
                "absolute -top-11 size-8 self-center disabled:invisible",
              )}
            >
              <ArrowDownIcon className="size-4" />
            </ThreadPrimitive.ScrollToBottom>
            <ChatComposer />
          </ThreadPrimitive.ViewportFooter>
        </div>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  );
}

function Welcome() {
  const aui = useAui();
  return (
    <div className="my-auto flex justify-center pb-8">
      <EmptyState>
        <EmptyStateGreeting>What can I help with?</EmptyStateGreeting>
        <EmptyStateSuggestions>
          {data.suggestions.map((suggestion, index) => (
            <EmptyStateSuggestion
              key={suggestion.title}
              index={index}
              onClick={() => aui.thread().append(suggestion.prompt)}
            >
              {suggestion.title}
            </EmptyStateSuggestion>
          ))}
        </EmptyStateSuggestions>
      </EmptyState>
    </div>
  );
}
