// @vitest-environment jsdom

import { act } from "react";
import { installFastRefresh } from "@assistant-ui/x-react18/testing";
import { afterAll, afterEach, expect, it, vi } from "vitest";
import { useHostDestroySignal } from "./useHostDestroySignal";

const { scheduleRefresh } = installFastRefresh(vi);
const { cleanup, render } = await import("@testing-library/react");

afterEach(cleanup);
afterAll(() => vi.unstubAllGlobals());

let signal: AbortSignal | undefined;
let rendered: "before" | "after" | undefined;
const Before = () => {
  rendered = "before";
  signal = useHostDestroySignal();
  return null;
};
const After = () => {
  rendered = "after";
  signal = useHostDestroySignal();
  return null;
};

it("stays armed across a Fast Refresh of its host and aborts on unmount", async () => {
  const view = render(<Before />);
  const armed = signal!;

  await scheduleRefresh(Before, After, act);
  await act(async () => {});
  expect(rendered).toBe("after");
  expect(signal).toBe(armed);
  expect(armed.aborted).toBe(false);

  view.unmount();
  await act(async () => {});
  expect(armed.aborted).toBe(true);
});
