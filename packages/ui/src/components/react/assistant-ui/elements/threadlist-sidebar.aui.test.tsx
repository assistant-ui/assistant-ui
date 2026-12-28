import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resource } from "@assistant-ui/tap";
import {
  AuiConfig,
  AuiProvider,
  RemoteThreadList,
  type RemoteThreadListAdapter,
  useAuiState,
} from "@assistant-ui/react";

import * as BaseSidebar from "@/components/ui/sidebar";
import * as RadixSidebar from "@/components/ui/radix/sidebar";
import { ThreadListSidebar as ThreadListSidebarBase } from "./threadlist-sidebar.aui";
import { ThreadListSidebar as ThreadListSidebarRadix } from "./threadlist-sidebar.aui.radix";

const STUB_COMPOSER = { getState: () => ({}) };
const STUB_SUGGESTIONS = { getState: () => ({ suggestions: [] }) };
const STUB_THREAD_STATE = { isRunning: false, messages: [] };

const useStubThread = () => ({
  getState: () => STUB_THREAD_STATE,
  composer: () => STUB_COMPOSER,
  suggestions: () => STUB_SUGGESTIONS,
});
const StubThread = resource(useStubThread);

const makeAdapter = (): RemoteThreadListAdapter => ({
  list: async () => ({
    threads: [
      { remoteId: "trip", status: "regular", title: "Trip ideas" },
      { remoteId: "list", status: "regular", title: "Groceries" },
    ],
  }),
  initialize: async (threadId) => ({
    remoteId: threadId,
    externalId: undefined,
  }),
  rename: async () => {},
  archive: async () => {},
  unarchive: async () => {},
  delete: async () => {},
  generateTitle: async () => new ReadableStream() as never,
  fetch: async (remoteId) => ({ remoteId, status: "regular" }),
});

const ActiveTitle = () => {
  const title = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.title,
  );
  return <span data-testid="active">{title ?? "New chat"}</span>;
};

const flavors = [
  ["base", ThreadListSidebarBase, BaseSidebar],
  ["radix", ThreadListSidebarRadix, RadixSidebar],
] as const;

const originalWidth = window.innerWidth;
const viewport = new EventTarget();

const resize = (width: number) => {
  window.innerWidth = width;
  act(() => {
    viewport.dispatchEvent(new Event("change"));
  });
};

beforeEach(() => {
  window.innerWidth = 390;
  vi.stubGlobal("matchMedia", () => viewport);
});

afterEach(() => {
  cleanup();
  window.innerWidth = originalWidth;
  vi.unstubAllGlobals();
});

describe.each(flavors)(
  "ThreadListSidebar (%s)",
  (_, ThreadListSidebar, { SidebarProvider, SidebarTrigger }) => {
    const openSidebar = async () => {
      render(
        <AuiProvider
          config={AuiConfig({
            threads: RemoteThreadList({
              adapter: makeAdapter(),
              thread: () => StubThread() as never,
            }),
          })}
        >
          <SidebarProvider>
            <ThreadListSidebar />
            <SidebarTrigger />
            <ActiveTitle />
          </SidebarProvider>
        </AuiProvider>,
      );
      fireEvent.click(screen.getByText("Toggle Sidebar"));
      await screen.findByText("Trip ideas");
    };

    it("stays open while searching and closes on a result or New Thread", async () => {
      await openSidebar();
      const search = screen.getByLabelText("Search threads");
      fireEvent.click(search);
      fireEvent.change(search, { target: { value: "trip" } });
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(screen.queryByText("Groceries")).toBeNull();

      fireEvent.click(screen.getByText("Trip ideas"));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(screen.getByTestId("active").textContent).toBe("Trip ideas");

      fireEvent.click(screen.getByText("Toggle Sidebar"));
      fireEvent.click(await screen.findByText("New Thread"));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(screen.getByTestId("active").textContent).toBe("New chat");
    });

    it("keeps the sheet open when a pick is cancelled", async () => {
      await openSidebar();
      const trip = screen.getByText("Trip ideas");
      trip.addEventListener("click", (event) => event.preventDefault());
      expect(fireEvent.click(trip)).toBe(false);
      expect(screen.getByRole("dialog")).toBeTruthy();
      expect(screen.getByTestId("active").textContent).toBe("New chat");
    });

    it("preserves the open phone sheet across a desktop pick", async () => {
      await openSidebar();
      resize(1280);
      expect(screen.queryByRole("dialog")).toBeNull();
      fireEvent.click(screen.getByText("Trip ideas"));
      await waitFor(() =>
        expect(screen.getByTestId("active").textContent).toBe("Trip ideas"),
      );

      resize(390);
      expect(await screen.findByRole("dialog")).toBeTruthy();
    });
  },
);
