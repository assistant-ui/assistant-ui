/**
 * Store selector wake-up: N `useAuiState` subscribers read one client whose
 * every write wakes them, but each selector returns a stable value, so React
 * renders nothing and the sample is the store's notify and tracked-read path.
 * This is the shape of a `thread.isRunning` selector in every message of a
 * streaming thread.
 *
 *   pnpm turbo run build --filter=@assistant-ui/store
 *   pnpm exec vitest bench --run bench/store-selector-wake.bench.tsx
 */
import { describe, inject, test } from "vitest";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { flushTapSync, resource } from "@assistant-ui/tap";
import {
  AuiConfig,
  AuiProvider,
  useAui,
  useAuiState,
} from "@assistant-ui/store";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = false;

const Thread = resource(function useThread() {
  const [count, setCount] = useState(0);
  return { getState: () => ({ count, isRunning: true }), setCount };
});

type Client = { thread: { setCount: (n: number) => void } };

const Subscriber = () => {
  useAuiState(
    (s) =>
      (s as unknown as { thread: { isRunning: boolean } }).thread.isRunning,
  );
  return null;
};

const mount = (n: number) => {
  let aui!: Client;
  const Grab = () => {
    aui = useAui() as unknown as Client;
    return null;
  };
  const config = AuiConfig({ thread: Thread() } as unknown as AuiConfig.Input);
  const root = createRoot(document.createElement("div"));
  flushSync(() =>
    root.render(
      <AuiProvider config={config}>
        <Grab />
        {Array.from({ length: n }, (_, i) => (
          <Subscriber key={i} />
        ))}
      </AuiProvider>,
    ),
  );
  let count = 0;
  return {
    write: () =>
      flushSync(() => flushTapSync(() => aui.thread.setCount(++count))),
    unmount: () => flushSync(() => root.unmount()),
  };
};

describe("store: one client write wakes N selectors that bail out", () => {
  for (const n of [100, 1000]) {
    let host: ReturnType<typeof mount>;
    test(`${n} selectors`, async ({ bench }) => {
      await bench(
        `${n} selectors`,
        {
          beforeAll: () => {
            host = mount(n);
          },
          afterAll: () => host.unmount(),
        },
        () => host.write(),
      ).run(inject("benchSampling"));
    });
  }
});
