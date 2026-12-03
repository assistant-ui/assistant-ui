// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { RemoteComponent, type HostProps } from "./RemoteComponent.js";

it("reports a rejected URL on each visible load attempt and recovers on a valid source", async () => {
  let enterViewport!: () => void;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => new EventTarget());
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(notify: (entries: { isIntersecting: boolean }[]) => void) {
        enterViewport = () => notify([{ isIntersecting: true }]);
      }
      observe() {}
      disconnect() {}
    },
  );

  const onError = vi.fn<NonNullable<HostProps["onError"]>>();
  const view = (src: string) => (
    <RemoteComponent
      src={src}
      loading="lazy"
      fallback="waiting"
      onError={onError}
      errorFallback={(err, retry) => (
        <button onClick={retry}>{err.message}</button>
      )}
    />
  );
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    const invalid = view("data:text/plain,remote");
    expect(renderToString(invalid)).toContain("waiting");
    await act(() => root.render(invalid));
    expect(host.textContent).toBe("waiting");
    expect(onError).not.toHaveBeenCalled();

    await act(enterViewport);
    expect(onError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        code: "load",
        message: "Invalid remote component URL: data:text/plain,remote",
      }),
      { fatal: true },
    );
    expect(host.textContent).toBe(onError.mock.calls[0]![0].message);

    await act(() => host.querySelector("button")!.click());
    expect(onError).toHaveBeenCalledTimes(2);

    await act(() => root.render(view("/widget")));
    expect(onError).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ code: "security" }),
      { fatal: true },
    );
    expect(host.textContent).toBe(onError.mock.calls[2]![0].message);

    await act(() => root.render(view("https://widget.example/")));
    expect(host.textContent).toBe("waiting");
    expect(host.querySelector("iframe")!.src).toMatch(
      /^https:\/\/widget\.example\//,
    );
    expect(onError).toHaveBeenCalledTimes(3);
  } finally {
    await act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
