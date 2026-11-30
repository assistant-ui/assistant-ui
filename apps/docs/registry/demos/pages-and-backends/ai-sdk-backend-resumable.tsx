"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  AssistantRuntimeProvider,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import {
  AssistantChatTransport,
  createResumableSessionStorage,
  frontendTools,
  useAISDKChat,
  useChatRuntime,
  type ResumableClientStorage,
} from "@assistant-ui/ai-sdk";
import {
  convertToModelMessages,
  streamText,
  UI_MESSAGE_STREAM_HEADERS,
  type UIMessage,
} from "ai";
import {
  createInMemoryResumableStreamStore,
  createResumableStreamContext,
  RESUMABLE_STREAM_ID_HEADER,
} from "assistant-stream/resumable";
import { RotateCwIcon } from "lucide-react";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import {
  field,
  live,
  paper,
  pressable,
} from "@/components/assistant-ui/elements/surfaces";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  createInPageFetch,
  createTestModel,
  type ChatRequestBody,
} from "./ai-sdk-route";

const FIRST_PROMPT = "Write a long answer, then reload the frame.";

const reply = ({ lastUserText }: { lastUserText: string }) =>
  `This run is written to the resumable stream store as it streams. Reload the frame while it is still going: the page unmounts, its request is cancelled, and the producer keeps writing. The new mount finds the stream id in sessionStorage, calls GET /api/chat/resume/[streamId], and replays the stored events before it follows the live ones to the finish event. You wrote: “${lastUserText}”`;

type StoreState = {
  streamId: string;
  chunks: number;
  status: "streaming" | "done" | "error";
};

type LogLine = { id: number; text: string; detail?: string };

function createResumableServer(report: {
  log: (text: string, detail?: string) => void;
  store: (change: (state: StoreState | null) => StoreState | null) => void;
}) {
  const store = createInMemoryResumableStreamStore();
  const resumableContext = createResumableStreamContext({
    store,
    onAppend: (streamId) =>
      report.store((state) =>
        state?.streamId === streamId
          ? { ...state, chunks: state.chunks + 1 }
          : state,
      ),
    onFinalize: (streamId, status) => {
      report.store((state) =>
        state?.streamId === streamId ? { ...state, status } : state,
      );
      report.log(`Store finalized ${streamId}`, status);
    },
  });
  const model = createTestModel(reply, 150);
  let streams = 0;

  async function POST(req: Request) {
    const { messages, system, tools }: ChatRequestBody = await req.json();

    const streamId = `stream-${++streams}`;
    report.store(() => ({ streamId, chunks: 0, status: "streaming" }));

    const aiSDKTools = { ...frontendTools(tools ?? {}) };
    const result = streamText({
      model,
      messages: await convertToModelMessages(messages, { tools: aiSDKTools }),
      tools: aiSDKTools,
      ...(system === undefined ? {} : { system }),
    });

    const body = result.toUIMessageStreamResponse().body;
    if (!body) {
      throw new Error("UI message stream response has no body");
    }
    const stream = await resumableContext.run(streamId, () => body);

    return new Response(stream, {
      headers: {
        ...UI_MESSAGE_STREAM_HEADERS,
        [RESUMABLE_STREAM_ID_HEADER]: streamId,
      },
    });
  }

  async function GET(
    _req: Request,
    context: { params: Promise<{ streamId: string }> },
  ) {
    const { streamId } = await context.params;
    const stream = await resumableContext.resume(streamId);

    if (!stream) {
      return new Response(JSON.stringify({ error: "stream not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(stream, {
      headers: {
        ...UI_MESSAGE_STREAM_HEADERS,
        [RESUMABLE_STREAM_ID_HEADER]: streamId,
      },
    });
  }

  const fetch = createInPageFetch(async (req) => {
    const { pathname } = new URL(req.url);
    const resume = pathname.match(/^\/api\/chat\/resume\/([^/]+)$/);
    const res =
      req.method === "POST" && pathname === "/api/chat"
        ? await POST(req)
        : req.method === "GET" && resume?.[1]
          ? await GET(req, {
              params: Promise.resolve({
                streamId: decodeURIComponent(resume[1]),
              }),
            })
          : new Response(null, { status: 404 });
    const streamId = res.headers.get(RESUMABLE_STREAM_ID_HEADER);
    report.log(
      `${req.method} ${pathname} ${res.status}`,
      streamId === null
        ? undefined
        : `${RESUMABLE_STREAM_ID_HEADER}: ${streamId}`,
    );
    return res;
  });

  return { fetch };
}

type ReadHistory = () => UIMessage[];

function TrackHistory({
  storage,
  historyRef,
}: {
  storage: ResumableClientStorage;
  historyRef: RefObject<ReadHistory | null>;
}) {
  const chat = useAISDKChat();
  useEffect(() => {
    historyRef.current = () => {
      const messages = chat?.messages ?? [];
      if (storage.getStreamId() === null) return messages;
      const lastUser = messages.findLastIndex((m) => m.role === "user");
      return messages.slice(0, lastUser + 1);
    };
  });
  return null;
}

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

function Frame({
  fetch,
  storageKey,
  history,
  historyRef,
  sendFirstTurn,
}: {
  fetch: ReturnType<typeof createResumableServer>["fetch"];
  storageKey: string;
  history: UIMessage[];
  historyRef: RefObject<ReadHistory | null>;
  sendFirstTurn: boolean;
}) {
  const [storage] = useState(() =>
    createResumableSessionStorage({ key: storageKey }),
  );
  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/chat",
        fetch,
        resumable: {
          storage,
          resumeApi: (streamId) => `/api/chat/resume/${streamId}`,
        },
      }),
    [fetch, storage],
  );
  const runtime = useChatRuntime({ transport, messages: history });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <TrackHistory storage={storage} historyRef={historyRef} />
      {sendFirstTurn && <SendFirstTurn />}
      <Thread autoFocus={false} />
    </AssistantRuntimeProvider>
  );
}

export function AiSdkBackendResumableDemo() {
  const storageKey = `aui-demo-resumable-${useId()}`;
  const [lines, setLines] = useState<LogLine[]>([]);
  const [storeState, setStoreState] = useState<StoreState | null>(null);
  const [server] = useState(() => {
    createResumableSessionStorage({ key: storageKey }).clear();
    let next = 0;
    return createResumableServer({
      log: (text, detail) =>
        setLines((list) => [
          ...list,
          { id: ++next, text, ...(detail === undefined ? {} : { detail }) },
        ]),
      store: setStoreState,
    });
  });
  const [frame, setFrame] = useState({ mount: 1, history: [] as UIMessage[] });
  const historyRef = useRef<ReadHistory | null>(null);
  const logRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);

  const reload = () => {
    const history = historyRef.current?.() ?? [];
    historyRef.current = null;
    setLines((list) => [
      ...list,
      { id: -frame.mount, text: `Frame reloaded (mount ${frame.mount + 1})` },
    ]);
    setFrame({ mount: frame.mount + 1, history });
  };

  return (
    <figure
      className={cn(
        paper,
        "rounded-document flex h-[32rem] w-full max-w-2xl flex-col overflow-hidden",
      )}
    >
      <figcaption className="border-foreground/10 text-muted-foreground flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b px-4 py-2.5 text-xs">
        <span className="text-foreground font-mono">
          app/api/chat/resume/[streamId]/route.ts
        </span>
        <span>In-memory store and test model, both in this page</span>
      </figcaption>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <div className="min-h-0 flex-[3]">
          <Frame
            key={frame.mount}
            fetch={server.fetch}
            storageKey={storageKey}
            history={frame.history}
            historyRef={historyRef}
            sendFirstTurn={frame.mount === 1}
          />
        </div>
        <div
          className={cn(field, "flex min-h-0 flex-[2] flex-col sm:max-w-72")}
        >
          <div className="flex items-center justify-between gap-3 px-3 pt-3 pb-2">
            <p role="status" className="text-muted-foreground text-xs">
              {storeState === null ? (
                "No stream yet"
              ) : (
                <>
                  <span className="text-foreground font-mono">
                    {storeState.streamId}
                  </span>{" "}
                  <span
                    className={cn(
                      storeState.status === "streaming" && live,
                      "tabular-nums",
                    )}
                  >
                    {storeState.status}, {storeState.chunks} chunks stored
                  </span>
                </>
              )}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={reload}
              className={cn(pressable, "shrink-0")}
            >
              <RotateCwIcon aria-hidden />
              Reload frame
            </Button>
          </div>
          <ol
            ref={logRef}
            role="log"
            aria-label="Requests the routes served"
            tabIndex={0}
            className="focus-visible:ring-ring/50 min-h-0 flex-1 overflow-y-auto px-3 pb-3 outline-none focus-visible:ring-1"
          >
            {lines.map((line) => (
              <li key={line.id} className="py-1">
                <p
                  className={cn(
                    "text-xs",
                    line.id > 0
                      ? "text-foreground font-mono text-[11px]"
                      : "text-muted-foreground",
                  )}
                >
                  {line.text}
                </p>
                {line.detail && (
                  <p className="text-muted-foreground truncate font-mono text-[11px]">
                    {line.detail}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </figure>
  );
}
