import { describe, expect, it, onTestFinished, vi } from "vitest";
import {
  flush,
  createComponent,
  createSignal,
  createUniqueId,
  onCleanup,
  onSettled,
  type Accessor,
} from "solid-js";
import { hydrate } from "@solidjs/web";
import { AuiConfig, type AssistantClient } from "@assistant-ui/store/client";
import { AuiProvider } from "./AuiProvider";
import { AuiContext, defaultContext } from "./context";
import { useAui } from "./useAui";
import { useAuiEvent } from "./useAuiEvent";
import { useAuiState } from "./useAuiState";
import {
  flushSync,
  MessageClient,
  MountEffectItems,
  ThreadClient,
  captureAui,
  messageDerived,
  mount,
  providerWith,
  trackers,
  type AnyClient,
  ThrowingCleanup,
} from "./testUtils";

describe("AuiProvider", () => {
  it.each([
    { nested: false, events: false },
    { nested: true, events: false },
    { nested: false, events: true },
    { nested: true, events: true },
  ])(
    "reads pre-effect state during render and mounted state afterward (nested: $nested, events: $events)",
    ({ nested, events }) => {
      let aui!: AnyClient;
      let items!: Accessor<string[]>;
      let firstRead!: string[];
      let mountedRead!: string[];
      const Child = () => {
        aui = useAui() as AnyClient;
        items = useAuiState((s) => (s as AnyClient).thread.items);
        firstRead = items();
        onSettled(() => {
          mountedRead = items();
        });
        return null;
      };
      const EventChild = () => {
        useAuiEvent("thread.pinged" as never, vi.fn());
        return createComponent(Child, {});
      };
      const Consumer = events ? EventChild : Child;
      const Nested = () =>
        providerWith(
          AuiConfig({ message: MessageClient({ id: "nested" }) } as never),
          () => createComponent(Consumer, {}),
          { extends: useAui() },
        );
      const { unmount } = mount(() =>
        providerWith(AuiConfig({ thread: MountEffectItems() } as never), () =>
          createComponent(nested ? Nested : Consumer, {}),
        ),
      );
      onTestFinished(unmount);

      expect(firstRead).toEqual([]);
      expect(mountedRead).toEqual(["loaded"]);
      expect(items()).toEqual(["loaded"]);

      flushSync(() => aui.thread.setItems(["updated"]));
      expect(items()).toEqual(["updated"]);
    },
  );

  it("provides a client built from the config", () => {
    const { Probe, getAui } = captureAui();
    const { unmount } = mount(() =>
      providerWith(AuiConfig({ thread: ThreadClient() } as never), Probe),
    );

    expect(getAui().thread.getState()).toEqual({ selected: 0 });

    flushSync(() => getAui().thread.setSelected(1));
    expect(getAui().thread.getState()).toEqual({ selected: 1 });

    unmount();
  });

  it("keeps the facade stable across structural changes", () => {
    const { Probe, getAui } = captureAui();
    const { unmount } = mount(() =>
      providerWith(
        AuiConfig({
          thread: ThreadClient(),
          message: messageDerived(),
        } as never),
        Probe,
      ),
    );

    const aui = getAui();
    expect(aui.message.getState().id).toBe("m0");

    flushSync(() => aui.thread.setSelected(1));

    expect(aui.message.getState().id).toBe("m1");

    unmount();
  });

  it("extends the parent provider's client with an explicit extends", () => {
    const { Probe, getAui } = captureAui();
    const Nested = () =>
      providerWith(AuiConfig({ message: messageDerived() } as never), Probe, {
        extends: useAui(),
      });
    const { unmount } = mount(() =>
      providerWith(AuiConfig({ thread: ThreadClient() } as never), () =>
        createComponent(Nested, {}),
      ),
    );

    const aui = getAui();
    expect(aui.message.getState().id).toBe("m0");
    expect(aui.thread.getState()).toEqual({ selected: 0 });

    flushSync(() => aui.thread.setSelected(1));
    expect(aui.message.getState().id).toBe("m1");

    unmount();
  });

  it("throws in dev when nested without an explicit extends", () => {
    const Nested = () =>
      providerWith(
        AuiConfig({ message: messageDerived() } as never),
        () => null,
      );
    expect(() =>
      mount(() =>
        providerWith(AuiConfig({ thread: ThreadClient() } as never), () =>
          createComponent(Nested, {}),
        ),
      ),
    ).toThrow("A parent AuiProvider exists.");
  });

  it("isolates from the parent with extends null", () => {
    const { Probe, getAui } = captureAui();
    const Isolated = () =>
      providerWith(
        AuiConfig({ message: MessageClient({ id: "iso" }) } as never),
        Probe,
        { extends: null },
      );
    const { unmount } = mount(() =>
      providerWith(AuiConfig({ thread: ThreadClient() } as never), () =>
        createComponent(Isolated, {}),
      ),
    );

    expect(getAui().message.getState()).toEqual({ id: "iso", text: "" });
    expect(() => getAui().thread.getState()).toThrow(
      'The current scope does not have a "thread" property.',
    );

    unmount();
  });

  it("applies config changes in place, keeping scope state", async () => {
    const { Probe, getAui } = captureAui();
    const [config, setConfig] = createSignal(
      AuiConfig({ message: MessageClient({ id: "m0" }) } as never),
    );
    const { unmount } = mount(() =>
      createComponent(AuiProvider, {
        get config() {
          return config();
        },
        get children() {
          return createComponent(Probe, {});
        },
      }),
    );

    flushSync(() => getAui().message.setText("draft"));
    expect(getAui().message.getState()).toEqual({ id: "m0", text: "draft" });

    flush(() =>
      setConfig(AuiConfig({ message: MessageClient({ id: "m1" }) } as never)),
    );
    await vi.waitFor(() => {
      expect(getAui().message.getState()).toEqual({ id: "m1", text: "draft" });
    });

    setConfig(
      AuiConfig({
        message: MessageClient({ id: "m1" }),
        thread: ThreadClient(),
      } as never),
    );
    await vi.waitFor(() => {
      expect(getAui().thread.getState()).toEqual({ selected: 0 });
    });
    expect(getAui().message.getState()).toEqual({ id: "m1", text: "draft" });

    flush(() =>
      setConfig(AuiConfig({ message: MessageClient({ id: "m1" }) } as never)),
    );
    await vi.waitFor(() => {
      expect(() => getAui().thread.getState()).toThrow(
        'The current scope does not have a "thread" property.',
      );
    });

    unmount();
  });

  it("destroys the client on unmount, releasing its scopes at once", () => {
    const { Probe } = captureAui();
    const { unmount } = mount(() =>
      providerWith(AuiConfig({ thread: ThreadClient() } as never), Probe),
    );

    const afterMount = trackers.threadCleanups;
    unmount();
    expect(trackers.threadCleanups).toBe(afterMount + 1);
  });

  it("reports a throwing cleanup and still disposes its subtree", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => errorSpy.mockRestore());
    const childDisposed = vi.fn();
    const Child = () => {
      onCleanup(childDisposed);
      return null;
    };
    const { unmount } = mount(() =>
      providerWith(AuiConfig({ thread: ThrowingCleanup() } as never), () =>
        createComponent(Child, {}),
      ),
    );

    expect(() => unmount()).not.toThrow();
    expect(childDisposed).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      "[assistant-ui] AuiProvider cleanup threw an error",
      expect.anything(),
    );
  });

  it("returns the throwing default client outside a provider", () => {
    let aui!: AssistantClient;
    const { unmount } = mount(() => {
      aui = useAui();
      return null;
    });

    expect(() => (aui as AnyClient).thread.getState()).toThrow(
      "Wrap your component in an <AuiProvider> component.",
    );

    unmount();
  });

  it("does not shift sibling hydration IDs or warn on nested providers", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const prevHy = (globalThis as Record<string, unknown>)._$HY;
    onTestFinished(() => {
      warnSpy.mockRestore();
      if (prevHy === undefined) {
        delete (globalThis as Record<string, unknown>)._$HY;
      } else {
        (globalThis as Record<string, unknown>)._$HY = prevHy;
      }
    });

    const run = (withProvider: boolean) => {
      (globalThis as Record<string, unknown>)._$HY = {
        events: [],
        completed: new WeakSet(),
        r: {},
      };
      const container = document.createElement("div");
      document.body.append(container);
      let afterTop!: string;
      let afterNested!: string;
      const dispose = hydrate(() => {
        const Nested = () => {
          const parent = useAui();
          return withProvider
            ? providerWith(
                AuiConfig({ message: MessageClient({ id: "m1" }) } as never),
                () => null,
                { extends: parent },
              )
            : createComponent(AuiContext, {
                value: defaultContext,
                children: null,
              });
        };
        const top = withProvider
          ? providerWith(AuiConfig({ thread: ThreadClient() } as never), () => {
              const nested = createComponent(Nested, {});
              afterNested = createUniqueId();
              return nested;
            })
          : createComponent(AuiContext, {
              value: defaultContext,
              get children() {
                const nested = createComponent(Nested, {});
                afterNested = createUniqueId();
                return nested;
              },
            });
        afterTop = createUniqueId();
        return top;
      }, container);
      dispose();
      container.remove();
      return { afterTop, afterNested };
    };

    const baseline = run(false);
    const actual = run(true);
    expect(actual).toEqual(baseline);
    expect(warnSpy).not.toHaveBeenCalledWith(
      expect.stringContaining("RUN_WITH_ANCESTOR_OWNER"),
    );
  });
});
