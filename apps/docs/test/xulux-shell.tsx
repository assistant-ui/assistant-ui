import type { ComponentProps, ComponentType } from "react";
import {
  act,
  cleanup,
  render,
  type RenderOptions,
} from "@testing-library/react";
import { onTestFinished, vi } from "vitest";
import {
  AssistantRuntimeProvider,
  useExternalStoreRuntime,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { AssistantPanelProvider } from "../components/pages/docs/assistant/context";
import type { XuluxShell } from "../components/xulux/shell/XuluxShell";
import { XuluxAnalyticsProvider } from "../lib/xulux/analytics-context";
import { createInitialLearnProgress } from "../lib/xulux/learn/progress";
import { DEFAULT_LEARN_COURSE_ID } from "../lib/xulux/learn/registry";
import type { LearnProgress } from "../lib/xulux/learn/types";
import { getXuluxHostedTemplatesCatalog } from "../lib/xulux/templates-catalog";

type XuluxShellProps = ComponentProps<typeof XuluxShell>;

export type ViewportController = {
  setWidth: (width: number) => void;
};

export function stubViewport(initialWidth: number): ViewportController {
  let width = initialWidth;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();

  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    get: () => width,
  });

  vi.stubGlobal("matchMedia", (query: string) => {
    const match = query.match(/max-width:\s*(\d+)px/);
    const maxWidth = match ? Number(match[1]) : 0;
    const mql: MediaQueryList = {
      media: query,
      get matches() {
        return width <= maxWidth;
      },
      onchange: null,
      addEventListener: (
        _type: string,
        listener: EventListenerOrEventListenerObject | null,
      ) => {
        if (typeof listener === "function") {
          listeners.add(listener as (event: MediaQueryListEvent) => void);
        }
      },
      removeEventListener: (
        _type: string,
        listener: EventListenerOrEventListenerObject | null,
      ) => {
        if (typeof listener === "function") {
          listeners.delete(listener as (event: MediaQueryListEvent) => void);
        }
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => true,
    };
    return mql;
  });

  return {
    setWidth(nextWidth: number) {
      width = nextWidth;
      const event = {
        matches: nextWidth <= 639,
        media: "(max-width: 639px)",
      } as MediaQueryListEvent;
      act(() => {
        for (const listener of listeners) {
          listener(event);
        }
      });
    },
  };
}

export function renderXuluxShell(
  Shell: ComponentType<XuluxShellProps>,
  {
    initialWidth = 1280,
    mode = "playground",
    learnReady = mode !== "learn",
    learnProgress = createInitialLearnProgress(DEFAULT_LEARN_COURSE_ID),
    messages: initialMessages = [],
    renderOptions,
  }: {
    initialWidth?: number;
    mode?: XuluxShellProps["mode"];
    learnReady?: boolean;
    learnProgress?: LearnProgress;
    messages?: ThreadMessageLike[];
    renderOptions?: RenderOptions;
  } = {},
) {
  const originalScrollTo = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "scrollTo",
  );
  const originalInnerWidth = Object.getOwnPropertyDescriptor(
    window,
    "innerWidth",
  );

  onTestFinished(() => {
    cleanup();
    vi.unstubAllGlobals();
    if (originalScrollTo) {
      Object.defineProperty(
        HTMLElement.prototype,
        "scrollTo",
        originalScrollTo,
      );
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
    }
    if (originalInnerWidth) {
      Object.defineProperty(window, "innerWidth", originalInnerWidth);
    }
  });

  const viewport = stubViewport(initialWidth);
  const catalog = getXuluxHostedTemplatesCatalog();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/api/xulux/templates")) {
        return Response.json(catalog);
      }
      return new Response("Not found", { status: 404 });
    }),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("CSS", { ...globalThis.CSS, supports: () => false });
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    configurable: true,
    value: vi.fn(),
  });

  const onUpdateLearnProgress = vi.fn();

  function Harness({
    messages,
    ready,
    progress,
  }: {
    messages: ThreadMessageLike[];
    ready: boolean;
    progress: LearnProgress;
  }) {
    const runtime = useExternalStoreRuntime({
      messages,
      convertMessage: (message) => message,
      onNew: async () => {},
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <AssistantPanelProvider>
          <XuluxAnalyticsProvider sessionId="test-session">
            <div data-sub-project-header-portal="" />
            <Shell
              mode={mode}
              courseId={DEFAULT_LEARN_COURSE_ID}
              autoStart={false}
              autoStartSource="suggestion"
              active
              learnProgress={progress}
              learnReady={ready}
              onUpdateLearnProgress={onUpdateLearnProgress}
              sessionId="test-session"
              onSetSessionId={vi.fn()}
              onSetSelectedTemplateContext={vi.fn()}
              onSetActivePreviewContext={vi.fn()}
              onResetSession={vi.fn()}
            />
          </XuluxAnalyticsProvider>
        </AssistantPanelProvider>
      </AssistantRuntimeProvider>
    );
  }

  let currentMessages = initialMessages;
  let currentReady = learnReady;
  let currentProgress = learnProgress;

  const result = render(
    <Harness
      messages={currentMessages}
      ready={currentReady}
      progress={currentProgress}
    />,
    renderOptions,
  );

  return {
    ...result,
    viewport,
    onUpdateLearnProgress,
    setMessages(nextMessages: ThreadMessageLike[]) {
      currentMessages = nextMessages;
      result.rerender(
        <Harness
          messages={currentMessages}
          ready={currentReady}
          progress={currentProgress}
        />,
      );
    },
    setLearnState(next: {
      learnReady?: boolean;
      learnProgress?: LearnProgress;
    }) {
      if (next.learnReady !== undefined) currentReady = next.learnReady;
      if (next.learnProgress !== undefined)
        currentProgress = next.learnProgress;
      result.rerender(
        <Harness
          messages={currentMessages}
          ready={currentReady}
          progress={currentProgress}
        />,
      );
    },
  };
}
