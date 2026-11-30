"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AssistantRuntimeProvider,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import {
  field,
  live,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  createChatRoute,
  createInPageFetch,
  createTestModel,
  tapWireEvents,
  type ChatRequestBody,
  type WireEvent,
} from "./ai-sdk-route";

const FIRST_PROMPT = "Stream a short answer.";

type Exchange = {
  id: number;
  request: string;
  status: number;
  headers: string[];
  events: WireEvent[];
  done: boolean;
};

const SHOWN_HEADERS = ["content-type", "x-vercel-ai-ui-message-stream"];

const reply = ({ lastUserText }: { lastUserText: string }) =>
  `Each word of this reply left the route as its own text-delta event. You wrote: “${lastUserText}”`;

function SendFirstTurn() {
  const aui = useAui();
  const isLoading = useAuiState((s) => s.thread.isLoading);
  const sent = useRef(false);

  useEffect(() => {
    if (isLoading || sent.current) return;
    sent.current = true;
    aui.thread().append(FIRST_PROMPT);
  }, [aui, isLoading]);

  return null;
}

function useRouteWithWireLog() {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [fetch] = useState(() => {
    const POST = createChatRoute(createTestModel(reply, 70));
    let next = 0;
    return createInPageFetch(async (req) => {
      const id = ++next;
      const body = (await req.clone().json()) as ChatRequestBody;
      const res = await POST(req);
      const headers = SHOWN_HEADERS.flatMap((name) => {
        const value = res.headers.get(name);
        return value === null ? [] : [`${name}: ${value}`];
      });
      setExchanges((list) => [
        ...list,
        {
          id,
          request: `${body.messages.length} UI ${
            body.messages.length === 1 ? "message" : "messages"
          }, ${Object.keys(body.tools ?? {}).length} tools`,
          status: res.status,
          headers,
          events: [],
          done: false,
        },
      ]);
      const update = (change: (exchange: Exchange) => Exchange) =>
        setExchanges((list) =>
          list.map((exchange) =>
            exchange.id === id ? change(exchange) : exchange,
          ),
        );
      return tapWireEvents(res, (event) =>
        update((exchange) => ({
          ...exchange,
          done:
            exchange.done ||
            event.type === "[DONE]" ||
            event.type === "aborted",
          events: [
            ...exchange.events,
            { ...event, index: exchange.events.length },
          ],
        })),
      );
    });
  });
  return { exchanges, fetch };
}

function WireLog({ exchanges }: { exchanges: Exchange[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const count = exchanges.reduce((n, e) => n + e.events.length, 0);
  const latest = exchanges.at(-1);
  const headingId = useId();

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);

  return (
    <section
      aria-labelledby={headingId}
      className="flex min-h-0 flex-1 flex-col"
    >
      <h3
        id={headingId}
        className="text-muted-foreground flex items-baseline justify-between gap-2 px-3 pt-2.5 pb-1.5 text-xs"
      >
        <span>Response body</span>
        {latest && (
          <span
            role="status"
            className={cn("tabular-nums", !latest.done && live)}
          >
            {latest.done ? `${count} events` : "streaming"}
          </span>
        )}
      </h3>
      <div
        ref={scrollRef}
        tabIndex={0}
        aria-label="Events the route streamed"
        className="focus-visible:ring-ring/50 min-h-0 flex-1 overflow-y-auto px-3 pb-3 outline-none focus-visible:ring-1"
      >
        {exchanges.length === 0 && (
          <p className="text-muted-foreground py-1 text-xs">
            Waiting for the first request.
          </p>
        )}
        {exchanges.map((exchange) => (
          <div key={exchange.id} className="mb-3 last:mb-0">
            <p className="font-mono text-[11px] leading-5">
              <span className="text-foreground">POST /api/chat</span>{" "}
              <span className="text-muted-foreground">{exchange.status}</span>
            </p>
            <p className="text-muted-foreground text-xs">{exchange.request}</p>
            {exchange.headers.map((header) => (
              <p
                key={header}
                className="text-muted-foreground truncate font-mono text-[11px] leading-5"
              >
                {header}
              </p>
            ))}
            <ol className="mt-1 font-mono text-[11px] leading-5">
              {exchange.events.map((event) => (
                <li key={event.index} className="flex min-w-0 gap-2">
                  <span className="text-muted-foreground/70 w-5 shrink-0 text-right tabular-nums">
                    {event.index + 1}
                  </span>
                  <span className="text-foreground shrink-0">{event.type}</span>
                  <span className="text-muted-foreground truncate whitespace-pre">
                    {event.detail}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AiSdkBackendDemo() {
  const { exchanges, fetch } = useRouteWithWireLog();
  const runtime = useChatRuntime({
    transport: new AssistantChatTransport({ api: "/api/chat", fetch }),
  });

  return (
    <figure
      className={cn(
        paper,
        "rounded-document flex h-[32rem] w-full max-w-2xl flex-col overflow-hidden",
      )}
    >
      <figcaption className="border-foreground/10 text-muted-foreground flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-4 py-2.5 text-xs">
        <span className="text-foreground font-mono">app/api/chat/route.ts</span>
        <span>Runs in this page with an AI SDK test model</span>
      </figcaption>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <div className="min-h-0 flex-[3] sm:flex-[3]">
          <AssistantRuntimeProvider runtime={runtime}>
            <SendFirstTurn />
            <Thread autoFocus={false} />
          </AssistantRuntimeProvider>
        </div>
        <div
          className={cn(
            field,
            "flex min-h-0 flex-[2] flex-col sm:max-w-72 sm:flex-[2]",
          )}
        >
          <WireLog exchanges={exchanges} />
        </div>
      </div>
    </figure>
  );
}
