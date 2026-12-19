// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getXuluxHostedTemplatesCatalog } from "../../../lib/xulux/templates-catalog";
import { XuluxTemplateProvider } from "../chat/XuluxTemplateContext";
import { TemplatesModal } from "./TemplatesModal";
import { XuluxLandingPage } from "./XuluxLandingPage";

vi.mock("@/lib/xulux/analytics-context", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/xulux/analytics-context")>()),
  useXuluxAnalytics: () => ({ sessionId: "test", pathname: "/playground" }),
}));

const fetchCatalog = vi.fn<typeof fetch>();
const catalog = getXuluxHostedTemplatesCatalog();

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    fetchCatalog.mockImplementation(async () => Response.json(catalog)),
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
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
  vi.unstubAllGlobals();
});

function playground(headerOpen = false) {
  return (
    <XuluxTemplateProvider template={null}>
      <XuluxLandingPage onStartChat={vi.fn()} onSelectTemplate={vi.fn()} />
      <TemplatesModal
        openSurface="header"
        open={headerOpen}
        onOpenChange={vi.fn()}
        onSelect={vi.fn()}
      />
    </XuluxTemplateProvider>
  );
}

function deferCatalog() {
  let resolve!: (response: Response) => void;
  fetchCatalog.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  return resolve;
}

it("shares the pending catalog across the landing grid and both pickers", async () => {
  const resolve = deferCatalog();
  const { rerender } = render(playground());
  expect(fetchCatalog).toHaveBeenCalledTimes(1);
  expect(fetchCatalog.mock.calls[0]?.[0]).toBe("/api/xulux/templates");
  rerender(playground(true));
  expect(screen.getByText("Loading templates...")).toBeTruthy();
  rerender(playground());
  expect(fetchCatalog.mock.calls[0]?.[1]?.signal?.aborted).toBe(false);
  await act(async () => resolve(Response.json(catalog)));
  rerender(playground(true));
  const headerPicker = screen.getByRole("dialog", { name: "Templates" });
  expect(
    within(headerPicker).getByText("ChatGPT Style Assistant"),
  ).toBeTruthy();
  rerender(playground());
  fireEvent.click(screen.getByRole("button", { name: "Browse All" }));
  const picker = screen.getByRole("dialog", { name: "Templates" });
  expect(within(picker).getByText("ChatGPT Style Assistant")).toBeTruthy();
  expect(fetchCatalog).toHaveBeenCalledTimes(1);
});

it("only starts a live preview for the selected template", async () => {
  render(playground());
  fireEvent.click(await screen.findByRole("button", { name: "Browse All" }));
  const picker = screen.getByRole("dialog", { name: "Templates" });
  expect(document.querySelectorAll("iframe")).toHaveLength(0);
  const card = within(picker).getByRole("button", {
    name: /ChatGPT Style Assistant/,
  });
  expect(card.querySelector("img")?.getAttribute("src")).toBe(
    "/screenshot/playground/chatgpt.webp",
  );
  fireEvent.click(card);
  const detail = screen.getByRole("dialog", {
    name: "ChatGPT Style Assistant",
  });
  expect(document.querySelectorAll("iframe")).toHaveLength(1);
  expect(
    within(detail)
      .getByTitle("ChatGPT Style Assistant preview")
      .getAttribute("src"),
  ).toBe("/demos/chatgpt");
  expect(
    within(detail)
      .getByRole("link", { name: "Open in new tab" })
      .getAttribute("href"),
  ).toBe("/demos/chatgpt");
  expect(
    within(detail)
      .getByRole("link", { name: "Download app" })
      .getAttribute("href"),
  ).toBe("/api/xulux/demo-download?slug=chatgpt");
  fireEvent.click(
    within(detail).getByRole("button", { name: "Base Assistant UI" }),
  );
  expect(document.querySelectorAll("iframe")).toHaveLength(1);
  expect(
    within(detail).getByTitle("Base Assistant UI preview").getAttribute("src"),
  ).toBe("/demos/base");
});

it("keeps failed and missing thumbnails passive without moving focus", async () => {
  const demo = catalog.templates.find(({ id }) => id === "base")!;
  fetchCatalog.mockImplementation(async () =>
    Response.json({
      categories: [],
      templates: [
        { ...demo, screenshotUrl: "/broken.webp" },
        {
          ...demo,
          id: "missing",
          title: "No screenshot",
          screenshotUrl: undefined,
        },
      ],
    }),
  );
  render(playground());
  const button = await screen.findByRole("button", {
    name: /Base Assistant UI/,
  });
  button.focus();
  fireEvent.error(button.querySelector("img")!);
  expect(button.querySelector("img")).toBeNull();
  expect(document.activeElement).toBe(button);
  expect(document.querySelectorAll("iframe")).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: /No screenshot/ }));
  expect(screen.getByTitle("No screenshot preview").getAttribute("src")).toBe(
    "/demos/base",
  );
  expect(document.querySelectorAll("iframe")).toHaveLength(1);
});

it("shares a picker retry with the grid after an HTTP failure", async () => {
  fetchCatalog.mockResolvedValueOnce(new Response(null, { status: 503 }));
  render(playground(true));
  const picker = within(screen.getByRole("dialog", { name: "Templates" }));
  expect(await picker.findByText(/failed with 503/)).toBeTruthy();
  fireEvent.click(picker.getByRole("button", { name: "Try again" }));
  expect(await picker.findByText("ChatGPT Style Assistant")).toBeTruthy();
  expect(screen.getAllByText("ChatGPT Style Assistant")).toHaveLength(2);
  expect(fetchCatalog).toHaveBeenCalledTimes(2);
});

it("retries a network error from the landing page", async () => {
  fetchCatalog.mockRejectedValueOnce(new Error("Offline"));
  render(playground());
  expect(await screen.findByText("Offline")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(
    await screen.findByRole("button", { name: "Browse All" }),
  ).toBeTruthy();
  expect(fetchCatalog).toHaveBeenCalledTimes(2);
});

it("cancels an unfinished catalog on unmount and loads fresh data on remount", async () => {
  const resolve = deferCatalog();
  const { unmount } = render(playground());
  const signal = fetchCatalog.mock.calls[0]?.[1]?.signal;
  unmount();
  expect(signal?.aborted).toBe(true);
  render(playground());
  expect(await screen.findByText("ChatGPT Style Assistant")).toBeTruthy();
  await act(async () =>
    resolve(Response.json({ categories: [], templates: [] })),
  );
  expect(screen.getByText("ChatGPT Style Assistant")).toBeTruthy();
  expect(fetchCatalog).toHaveBeenCalledTimes(2);
});

it("loads only for catalog readers and discards successful data with its provider", async () => {
  const { rerender, unmount } = render(
    <XuluxTemplateProvider template={null}>Learn</XuluxTemplateProvider>,
  );
  expect(fetchCatalog).not.toHaveBeenCalled();
  rerender(playground());
  expect(await screen.findByText("ChatGPT Style Assistant")).toBeTruthy();
  unmount();
  fetchCatalog.mockResolvedValueOnce(
    Response.json({ categories: [], templates: [] }),
  );
  render(playground(true));
  expect(await screen.findByText("No templates available.")).toBeTruthy();
  expect(screen.queryByText("ChatGPT Style Assistant")).toBeNull();
  expect(fetchCatalog).toHaveBeenCalledTimes(2);
});
