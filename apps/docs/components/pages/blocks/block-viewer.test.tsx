// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type {
  GroupProps,
  PanelProps,
  SeparatorProps,
} from "react-resizable-panels";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlockViewer } from "./block-viewer";

type OnLayoutChanged = NonNullable<GroupProps["onLayoutChanged"]>;
type LayoutMetadata = Parameters<OnLayoutChanged>[1];

const panels = vi.hoisted(() => ({
  resize: vi.fn<(size: number | string) => void>(),
  percentage: 100,
  panelId: undefined as string | undefined,
  onLayoutChanged: undefined as GroupProps["onLayoutChanged"],
}));

vi.mock("react-resizable-panels", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("react-resizable-panels")>();
  return {
    ...actual,
    Group: ({
      children,
      className,
      onDoubleClick,
      onLayoutChanged,
    }: GroupProps) => {
      panels.onLayoutChanged = onLayoutChanged;
      return (
        <div
          data-slot="resizable-panel-group"
          className={className}
          onDoubleClick={onDoubleClick}
        >
          {children}
        </div>
      );
    },
    Panel: ({ id, panelRef, children, className }: PanelProps) => {
      if (panelRef) {
        if (typeof id === "string") panels.panelId = id;
        if (typeof panelRef === "object" && "current" in panelRef) {
          panelRef.current = {
            resize: (size: number | string) => {
              panels.resize(size);
            },
            getSize: () => ({
              asPercentage: panels.percentage,
              inPixels: 0,
            }),
          } as unknown as typeof panelRef.current;
        }
      }
      return (
        <div data-slot="resizable-panel" className={className}>
          {children}
        </div>
      );
    },
    Separator: ({
      children,
      className,
      elementRef,
      "aria-label": ariaLabel,
    }: SeparatorProps) => (
      <div
        ref={elementRef ?? null}
        data-slot="resizable-handle"
        role="separator"
        aria-label={ariaLabel}
        className={className}
      >
        {children}
      </div>
    ),
  };
});

type ObservedEntry = {
  callback: ResizeObserverCallback;
  targets: Set<Element>;
  observer: ResizeObserver;
};

const observers = new Set<ObservedEntry>();

class MockResizeObserver implements ResizeObserver {
  private readonly entry: ObservedEntry;

  constructor(callback: ResizeObserverCallback) {
    this.entry = {
      callback,
      targets: new Set(),
      observer: this,
    };
    observers.add(this.entry);
  }

  observe(target: Element) {
    this.entry.targets.add(target);
  }

  unobserve(target: Element) {
    this.entry.targets.delete(target);
  }

  disconnect() {
    this.entry.targets.clear();
    observers.delete(this.entry);
  }
}

function fireFrameResize(frame: Element, width: number) {
  act(() => {
    for (const entry of [...observers]) {
      if (!entry.targets.has(frame)) continue;
      entry.callback(
        [
          {
            target: frame,
            contentRect: { width } as DOMRectReadOnly,
          } as ResizeObserverEntry,
        ],
        entry.observer,
      );
    }
  });
}

const BLOCK_PROPS = {
  slug: "chat-basic",
  title: "Chat basic",
  previewUrl: "https://example.com/blocks/demos/chat-basic",
  image: {
    light: "/screenshot/blocks/chat-basic-light.webp",
    dark: "/screenshot/blocks/chat-basic-dark.webp",
  },
  files: [
    {
      path: "components/chat.tsx",
      code: "export function Chat() { return null; }",
    },
  ],
  entry: "components/chat.tsx",
};

beforeEach(() => {
  panels.resize = vi.fn<(size: number | string) => void>();
  panels.percentage = 100;
  panels.panelId = undefined;
  panels.onLayoutChanged = undefined;
  vi.stubGlobal("ResizeObserver", MockResizeObserver);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
});

afterEach(() => {
  cleanup();
  observers.clear();
  vi.unstubAllGlobals();
});

describe("BlockViewer", () => {
  it("re-applies the Tablet preset width when the preview frame resizes", () => {
    const { container } = render(<BlockViewer {...BLOCK_PROPS} />);
    const frame = container.querySelector(
      '[data-slot="resizable-panel-group"]',
    )?.parentElement;
    if (!frame) throw new Error("Expected preview frame");

    const tablet = screen.getByRole("button", { name: "Tablet" });
    fireEvent.click(tablet);

    expect(tablet.getAttribute("aria-pressed")).toBe("true");
    expect(panels.resize).toHaveBeenCalledTimes(1);
    expect(panels.resize).toHaveBeenLastCalledWith("768px");

    fireFrameResize(frame, 1024);

    expect(panels.resize).toHaveBeenCalledTimes(2);
    expect(panels.resize).toHaveBeenLastCalledWith("768px");

    fireFrameResize(frame, 1280);

    expect(panels.resize).toHaveBeenCalledTimes(3);
    expect(panels.resize).toHaveBeenLastCalledWith("768px");
  });

  it("stops re-applying the preset on frame resize after a user interaction layout change", () => {
    const { container } = render(<BlockViewer {...BLOCK_PROPS} />);
    const frame = container.querySelector(
      '[data-slot="resizable-panel-group"]',
    )?.parentElement;
    if (!frame) throw new Error("Expected preview frame");

    const tablet = screen.getByRole("button", { name: "Tablet" });
    fireEvent.click(tablet);
    fireFrameResize(frame, 1024);

    expect(panels.resize).toHaveBeenCalledTimes(2);
    expect(panels.panelId).toBeDefined();

    const panelId = panels.panelId!;
    panels.percentage = 60;
    act(() => {
      panels.onLayoutChanged?.({ [panelId]: 60 }, {
        isUserInteraction: true,
        requestedLayout: { [panelId]: 60 },
      } as LayoutMetadata);
    });

    expect(tablet.getAttribute("aria-pressed")).toBe("false");

    fireFrameResize(frame, 1280);

    expect(panels.resize).toHaveBeenCalledTimes(2);
  });
});
