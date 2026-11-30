"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, RotateCcw } from "lucide-react";
import {
  isShimLoadError,
  SafeContentFrame,
  type RenderedFrame,
  type SafeContentFrameOptions,
  type SandboxOption,
} from "safe-content-frame";
import {
  enableShadowDom,
  unsafeDisableShadowDom,
} from "safe-content-frame/shadow_dom";
import {
  field,
  ghostButton,
  inkButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

// Overview: one sandboxed widget

/** HTML a model might write, with a script that runs inside the sandbox. */
const HTML = `<!doctype html>
<html>
  <head>
    <meta name="color-scheme" content="light dark" />
    <style>
      body { margin: 0; padding: 20px; font: 14px/1.5 system-ui, sans-serif; background: transparent; }
      h1 { margin: 0 0 4px; font-size: 15px; font-weight: 600; }
      p { margin: 0 0 16px; opacity: 0.7; }
      button { font: inherit; padding: 6px 14px; border-radius: 999px; border: 1px solid color-mix(in srgb, currentColor 20%, transparent); background: transparent; color: inherit; cursor: pointer; }
    </style>
  </head>
  <body>
    <h1>Model-written widget</h1>
    <p>Its script runs here, on an origin of its own.</p>
    <button id="count" type="button">Clicked 0 times</button>
    <script>
      let clicks = 0;
      const button = document.getElementById("count");
      button.addEventListener("click", () => {
        clicks += 1;
        button.textContent = "Clicked " + clicks + (clicks === 1 ? " time" : " times");
      });
    </script>
  </body>
</html>`;

export function SafeContentFrameDemo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [origin, setOrigin] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const controller = new AbortController();
    let dispose: (() => void) | undefined;
    new SafeContentFrame("assistant-ui-library", { sandbox: ["allow-scripts"] })
      .renderHtml(HTML, container, { signal: controller.signal })
      .then((rendered) => {
        dispose = () => rendered.dispose();
        rendered.iframe.style.border = "0";
        rendered.iframe.style.width = "100%";
        rendered.iframe.style.height = "100%";
        setOrigin(rendered.origin);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      dispose?.();
    };
  }, []);

  return (
    <figure className="flex w-full max-w-md flex-col gap-2">
      <div
        ref={containerRef}
        className="border-border/60 h-48 overflow-hidden rounded-xl border"
      />
      <figcaption className="text-muted-foreground truncate font-mono text-[11px]">
        {failed
          ? "The sandbox could not load."
          : origin
            ? `Sandboxed on ${origin}`
            : "Loading the sandbox"}
      </figcaption>
    </figure>
  );
}

// Origins: salt, caching, and product

/**
 * Prints the frame's own origin and how many renders have used its storage.
 * The host's text color is written in, because the frame cannot read the page theme.
 */
const html = (color: string) => `<!doctype html>
<meta name="color-scheme" content="light dark" />
<style>
  body { margin: 0; padding: 0 10px; height: 100vh; display: flex; align-items: center; gap: 8px; font: 11px/1.3 ui-monospace, monospace; color: ${color}; background: transparent; }
  b { font-weight: 600; white-space: nowrap; }
  span { opacity: .65; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
<b id="visits"></b><span id="host"></span>
<script>
  var visits = Number(localStorage.getItem("visits") || 0) + 1;
  localStorage.setItem("visits", String(visits));
  document.getElementById("visits").textContent = visits === 1 ? "Fresh storage" : "Visit " + visits;
  document.getElementById("host").textContent = location.host;
</script>`;

type Mode = "random" | "caching" | "salt" | "product";

const MODES: {
  value: Mode;
  label: string;
  note: string;
  product: string;
  options: SafeContentFrameOptions;
}[] = [
  {
    value: "random",
    label: "Random salt",
    note: "The default: a new random salt, so every render gets a new domain and empty storage.",
    product: "docs-library",
    options: {},
  },
  {
    value: "caching",
    label: "enableBrowserCaching",
    note: "The salt comes from the content and page path, so the same HTML reuses its domain and cache.",
    product: "docs-library",
    options: { enableBrowserCaching: true },
  },
  {
    value: "salt",
    label: "Fixed salt",
    note: 'salt: "notes" pins the domain, so storage is shared across renders.',
    product: "docs-library",
    options: { salt: "notes" },
  },
  {
    value: "product",
    label: "Other product",
    note: 'The same fixed salt under product "docs-preview" hashes to a different domain.',
    product: "docs-preview",
    options: { salt: "notes" },
  },
];

type Render = { id: number; mode: Mode };

function FrameRow({
  mode,
  previousOrigin,
  onOrigin,
}: {
  mode: Mode;
  previousOrigin: string | undefined;
  onOrigin: (origin: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [origin, setOrigin] = useState<string>();
  const [failed, setFailed] = useState(false);
  const config = MODES.find((item) => item.value === mode) ?? MODES[0]!;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const controller = new AbortController();
    let dispose: (() => void) | undefined;
    new SafeContentFrame(config.product, config.options)
      .renderHtml(html(getComputedStyle(container).color), container, {
        signal: controller.signal,
      })
      .then((rendered) => {
        dispose = rendered.dispose;
        setOrigin(rendered.origin);
        onOrigin(rendered.origin);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      dispose?.();
    };
    // A row renders once; its mode never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const same = origin !== undefined && origin === previousOrigin;

  return (
    <li className={cn(field, "flex flex-col gap-0.5 rounded-lg px-2 py-1.5")}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs">{config.label}</span>
        <span
          className={cn(
            mono,
            same ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {failed
            ? "Could not load"
            : origin === undefined
              ? "Hashing"
              : previousOrigin === undefined
                ? "First render"
                : same
                  ? "Same domain as above"
                  : "New domain"}
        </span>
      </div>
      <div
        ref={containerRef}
        className="h-6 overflow-hidden"
        aria-label={origin ? `Frame on ${origin}` : "Loading frame"}
      />
    </li>
  );
}

export function SafeContentFrameOriginsDemo() {
  const [mode, setMode] = useState<Mode>("random");
  const [renders, setRenders] = useState<Render[]>([{ id: 0, mode: "random" }]);
  const [origins, setOrigins] = useState<Record<number, string>>({});
  const nextId = useRef(1);

  const add = () => {
    const id = nextId.current++;
    setRenders((list) => [...list, { id, mode }].slice(-4));
  };

  const reset = () => {
    const id = nextId.current++;
    setOrigins({});
    setRenders([{ id, mode }]);
  };

  const note = MODES.find((item) => item.value === mode)?.note ?? "";

  return (
    <div className="text-foreground flex w-full max-w-xl flex-col gap-2">
      <div
        role="group"
        aria-label="Salt"
        className={cn(
          field,
          "flex w-fit max-w-full flex-wrap gap-0.5 rounded-2xl p-0.5",
        )}
      >
        {MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={mode === item.value}
            onClick={() => setMode(item.value)}
            className={cn(
              "text-muted-foreground focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
              mode === item.value &&
                "bg-background text-foreground dark:bg-foreground/10 shadow-xs",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground text-xs">{note}</p>
      <ol aria-label="Renders" className="flex flex-col gap-1">
        {renders.map((render, index) => {
          const previous = renders[index - 1];
          return (
            <FrameRow
              key={render.id}
              mode={render.mode}
              previousOrigin={previous ? origins[previous.id] : undefined}
              onOrigin={(origin) =>
                setOrigins((map) => ({ ...map, [render.id]: origin }))
              }
            />
          );
        })}
      </ol>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={add}
          className={cn(
            inkButton,
            "flex h-7 items-center gap-1.5 rounded-full px-3 text-xs",
          )}
        >
          <Plus aria-hidden className="size-3.5" />
          Render again
        </button>
        <button
          type="button"
          onClick={reset}
          className={cn(ghostButton, "h-7 gap-1.5 px-2.5 text-xs")}
        >
          <RotateCcw aria-hidden className="size-3.5" />
          Start over
        </button>
      </div>
    </div>
  );
}

// Content types

const CONTENT_HTML = `<!doctype html>
<meta name="color-scheme" content="light dark" />
<style>
  body { margin: 0; padding: 14px 16px; font: 13px/1.5 system-ui, sans-serif; color: #1f2328; }
  h1 { margin: 0 0 2px; font-size: 14px; }
  code { font: 11px ui-monospace, monospace; background: #f1f1f1; padding: 1px 4px; border-radius: 4px; }
</style>
<h1>An HTML document</h1>
<p>Loaded from <code id="url"></code></p>
<script>
  var url = document.URL;
  document.getElementById("url").textContent = url.startsWith("blob:") ? "a Blob URL" : url.split("?")[0].slice(0, 48) + "…, via document.write";
</script>`;

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120">
  <rect x="0" y="0" width="320" height="120" fill="#ffffff"/>
  <circle cx="60" cy="60" r="34" fill="#f2b84b"/>
  <circle cx="160" cy="60" r="22" fill="#c2643c"/>
  <circle cx="250" cy="60" r="12" fill="#5e7fb8"/>
  <text x="160" y="112" font-family="system-ui, sans-serif" font-size="11" text-anchor="middle" fill="#57606a">image/svg+xml through renderRaw</text>
</svg>`;

const TEXT = `A plain text file, rendered with renderRaw(bytes, "text/plain").

Markup such as <script>alert(1)</script> shows as text: the
browser parses it as text/plain, never as HTML.`;

/** Builds a one-page PDF with correct cross-reference offsets. */
function buildPdf(): Uint8Array {
  const content =
    "BT /F1 16 Tf 24 84 Td (A PDF from renderPdf) Tj 0 -24 Td /F1 11 Tf (Shown by the browser viewer on its own domain.) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 140] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}

type Kind = "html" | "svg" | "text" | "pdf";

const KINDS: { value: Kind; label: string; call: string }[] = [
  { value: "html", label: "HTML", call: "renderHtml(html, container, opts)" },
  {
    value: "svg",
    label: "SVG",
    call: 'renderRaw(svg, "image/svg+xml", container)',
  },
  {
    value: "text",
    label: "Text",
    call: 'renderRaw(bytes, "text/plain; charset=utf-8", container)',
  },
  { value: "pdf", label: "PDF", call: "renderPdf(bytes, container)" },
];

function renderContent(
  frame: SafeContentFrame,
  kind: Kind,
  container: HTMLElement,
  signal: AbortSignal,
  documentWrite: boolean,
): Promise<RenderedFrame> {
  switch (kind) {
    case "html":
      return frame.renderHtml(CONTENT_HTML, container, {
        signal,
        unsafeDocumentWrite: documentWrite,
      });
    case "svg":
      return frame.renderRaw(SVG, "image/svg+xml", container, { signal });
    case "text":
      return frame.renderRaw(
        new TextEncoder().encode(TEXT),
        "text/plain; charset=utf-8",
        container,
        { signal },
      );
    case "pdf":
      return frame.renderPdf(buildPdf(), container, { signal });
  }
}

export function SafeContentFrameContentDemo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<Kind>("html");
  const [shadow, setShadow] = useState(false);
  const [documentWrite, setDocumentWrite] = useState(false);
  const [status, setStatus] = useState("Loading");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const controller = new AbortController();
    let rendered: RenderedFrame | undefined;
    const frame = new SafeContentFrame("docs-library", {
      useShadowDom: shadow ? enableShadowDom() : unsafeDisableShadowDom(),
    });
    renderContent(frame, kind, container, controller.signal, documentWrite)
      .then(async (result) => {
        rendered = result;
        const visible = container.querySelector("iframe") !== null;
        await result.fullyLoadedPromiseWithTimeout(8000);
        setStatus(
          `Rendered on ${new URL(result.origin).host.slice(0, 18)}… · iframe ${visible ? "in the light DOM" : "inside a closed shadow root"}`,
        );
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStatus(error instanceof Error ? error.message : "Could not render");
      });
    return () => {
      controller.abort();
      rendered?.dispose();
    };
  }, [kind, shadow, documentWrite]);

  const current = KINDS.find((item) => item.value === kind) ?? KINDS[0]!;

  return (
    <div className="text-foreground flex w-full max-w-xl flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Content type"
          className={cn(field, "flex gap-0.5 rounded-full p-0.5")}
        >
          {KINDS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={kind === item.value}
              onClick={() => {
                setStatus("Loading");
                setKind(item.value);
              }}
              className={cn(
                "text-muted-foreground focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                kind === item.value &&
                  "bg-background text-foreground dark:bg-foreground/10 shadow-xs",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="text-muted-foreground flex gap-3 text-xs">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={shadow}
              onChange={(event) => {
                setStatus("Loading");
                setShadow(event.target.checked);
              }}
              className="accent-foreground size-3.5"
            />
            useShadowDom
          </label>
          <label
            className={cn(
              "flex items-center gap-1.5",
              kind !== "html" && "opacity-50",
            )}
          >
            <input
              type="checkbox"
              checked={documentWrite}
              disabled={kind !== "html"}
              onChange={(event) => {
                setStatus("Loading");
                setDocumentWrite(event.target.checked);
              }}
              className="accent-foreground size-3.5"
            />
            unsafeDocumentWrite
          </label>
        </div>
      </div>

      <div
        ref={containerRef}
        className="border-border/60 h-[170px] overflow-hidden rounded-xl border bg-white"
      />

      <p className={cn(mono, "text-muted-foreground truncate")}>
        {current.call}
      </p>
      <p className="text-muted-foreground truncate text-xs" role="status">
        {status}
      </p>
    </div>
  );
}

// Messaging

/** Listens for host messages, answers on a transferred port, and posts its own events. */
const MESSAGING_HTML = `<!doctype html>
<meta name="color-scheme" content="light dark" />
<style>
  body { margin: 0; padding: 12px 14px; font: 13px/1.45 system-ui, sans-serif; transition: background .2s, color .2s; }
  body[data-theme="light"] { background: #ffffff; color: #1f2328; }
  body[data-theme="dark"] { background: #17181a; color: #e8e8e8; }
  p { margin: 0 0 8px; opacity: .75; font-size: 12px; }
  button { font: inherit; font-size: 12px; padding: 4px 12px; border-radius: 999px; border: 1px solid currentColor; background: transparent; color: inherit; cursor: pointer; }
  @media (prefers-reduced-motion: reduce) { body { transition: none; } }
</style>
<body data-theme="light">
  <p id="status">Waiting for the host</p>
  <button type="button" id="ping">Tell the host</button>
</body>
<script>
  var status = document.getElementById("status");
  var port;
  var presses = 0;
  window.addEventListener("message", function (event) {
    var data = event.data || {};
    if (data.type === "theme") {
      document.body.dataset.theme = data.value;
      status.textContent = "Theme set to " + data.value + " by sendMessage";
    }
    if (data.type === "port" && event.ports[0]) {
      port = event.ports[0];
      port.onmessage = function (message) { port.postMessage({ type: "pong", n: message.data.n }); };
      status.textContent = "Got a private MessagePort";
    }
  });
  document.getElementById("ping").onclick = function () {
    presses += 1;
    window.parent.postMessage({ type: "pressed", presses: presses }, "*");
  };
</script>`;

type MessageEntry = {
  id: number;
  kind: "accepted" | "dropped" | "host";
  text: string;
};

export function SafeContentFrameMessagingDemo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const renderedRef = useRef<RenderedFrame | null>(null);
  const portRef = useRef<MessagePort | null>(null);
  const [ready, setReady] = useState(false);
  const [portOpen, setPortOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [entries, setEntries] = useState<MessageEntry[]>([]);
  const nextId = useRef(0);
  const pings = useRef(0);

  const log = (kind: MessageEntry["kind"], text: string) =>
    setEntries((list) =>
      [{ id: nextId.current++, kind, text }, ...list].slice(0, 20),
    );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const controller = new AbortController();
    const started = performance.now();

    const onMessage = (event: MessageEvent) => {
      const rendered = renderedRef.current;
      if (!rendered) return;
      const data = event.data as { type?: unknown } | null;
      if (data?.type !== "pressed") return;
      if (event.source !== rendered.iframe.contentWindow) {
        log("dropped", `Not from the frame's window: ${JSON.stringify(data)}`);
        return;
      }
      if (event.origin !== rendered.origin) {
        log("dropped", `Wrong origin ${event.origin}`);
        return;
      }
      log("accepted", JSON.stringify(data));
    };
    window.addEventListener("message", onMessage);

    new SafeContentFrame("docs-library")
      .renderHtml(MESSAGING_HTML, container, { signal: controller.signal })
      .then(async (rendered) => {
        renderedRef.current = rendered;
        await rendered.fullyLoadedPromiseWithTimeout(8000);
        if (controller.signal.aborted) return;
        log(
          "host",
          `fullyLoadedPromiseWithTimeout resolved after ${Math.round(performance.now() - started)} ms`,
        );
        setReady(true);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          log(
            "host",
            error instanceof Error ? error.message : "Could not load",
          );
        }
      });

    return () => {
      controller.abort();
      window.removeEventListener("message", onMessage);
      portRef.current?.close();
      portRef.current = null;
      renderedRef.current?.dispose();
      renderedRef.current = null;
    };
  }, []);

  const sendTheme = (value: "light" | "dark") => {
    setTheme(value);
    renderedRef.current?.sendMessage({ type: "theme", value });
  };

  const openPort = () => {
    const rendered = renderedRef.current;
    if (!rendered) return;
    if (!portRef.current) {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) =>
        log("accepted", `On the port: ${JSON.stringify(event.data)}`);
      rendered.sendMessage({ type: "port" }, [channel.port2]);
      portRef.current = channel.port1;
      setPortOpen(true);
      log("host", "Transferred a MessagePort with sendMessage");
      return;
    }
    pings.current += 1;
    portRef.current.postMessage({ n: pings.current });
  };

  const forge = () => {
    window.postMessage(
      { type: "pressed", presses: 999 },
      window.location.origin,
    );
  };

  const buttonClass = cn(
    field,
    "focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs outline-hidden focus-visible:ring-1 disabled:opacity-50",
  );

  return (
    <div className="text-foreground @container flex w-full max-w-2xl flex-col gap-2">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={!ready}
          onClick={() => sendTheme(theme === "light" ? "dark" : "light")}
          className={buttonClass}
        >
          Send theme {theme === "light" ? "dark" : "light"}
        </button>
        <button
          type="button"
          disabled={!ready}
          onClick={openPort}
          className={buttonClass}
        >
          {portOpen ? "Ping on the port" : "Transfer a port"}
        </button>
        <button type="button" onClick={forge} className={buttonClass}>
          Post from this page
        </button>
      </div>
      <div className="grid gap-2 @lg:grid-cols-2">
        <div
          ref={containerRef}
          className="border-border/60 h-[96px] overflow-hidden rounded-xl border @lg:h-[176px]"
        />
        <ol
          role="log"
          aria-label="Messages"
          className="border-border/60 flex h-[132px] flex-col gap-0.5 overflow-y-auto rounded-xl border p-2 @lg:h-[176px]"
        >
          {entries.length === 0 && (
            <li className="text-muted-foreground p-1 text-xs">
              Loading the frame
            </li>
          )}
          {entries.map((entry) => (
            <li key={entry.id} className={cn(mono, "px-1 py-0.5 break-words")}>
              <span
                className={cn(
                  entry.kind === "dropped"
                    ? "text-red-600 dark:text-red-400"
                    : "text-muted-foreground",
                )}
              >
                {entry.kind}{" "}
              </span>
              {entry.text}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

// Sandbox flags

/** Tries what the optional sandbox flags gate and reports each result in the frame. */
const SANDBOX_HTML = `<!doctype html>
<meta name="color-scheme" content="light dark" />
<style>
  body { margin: 0; padding: 10px 12px; font: 12px/1.4 system-ui, sans-serif; color: #1f2328; background: #fff; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 3px 0; border-bottom: 1px solid #eaeef2; }
  .row:last-child { border: 0; }
  button { font: inherit; padding: 2px 10px; border-radius: 999px; border: 1px solid #d0d7de; background: #f6f8fa; cursor: pointer; }
  span { color: #57606a; }
  .yes { color: #1a7f37; } .no { color: #cf222e; }
</style>
<div class="row"><button type="button" id="popup">window.open</button><span id="popup-out">Not tried</span></div>
<div class="row"><button type="button" id="modal">confirm()</button><span id="modal-out">Not tried</span></div>
<div class="row"><span>Storage on this origin</span><span id="storage"></span></div>
<script>
  var mark = function (id, ok, text) { var el = document.getElementById(id); el.textContent = text; el.className = ok ? "yes" : "no"; };
  try { localStorage.setItem("probe", "1"); mark("storage", true, "Available"); } catch (error) { mark("storage", false, "Blocked"); }
  document.getElementById("popup").onclick = function () {
    var popup = window.open("about:blank", "_blank", "width=200,height=120");
    if (popup) { popup.close(); mark("popup-out", true, "Opened, then closed"); }
    else mark("popup-out", false, "Blocked");
  };
  document.getElementById("modal").onclick = function () {
    var started = Date.now();
    var answer = confirm("Allowed by allow-modals. Close me.");
    if (Date.now() - started < 40 && !answer) mark("modal-out", false, "Blocked, returned at once");
    else mark("modal-out", true, "Dialog shown");
  };
</script>`;

const FLAGS: { value: SandboxOption; label: string }[] = [
  { value: "allow-popups", label: "allow-popups" },
  { value: "allow-modals", label: "allow-modals" },
  { value: "allow-forms", label: "allow-forms" },
  { value: "allow-downloads", label: "allow-downloads" },
  {
    value: "allow-popups-to-escape-sandbox",
    label: "allow-popups-to-escape-sandbox",
  },
];

export function SafeContentFrameSandboxDemo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [flags, setFlags] = useState<SandboxOption[]>([]);
  const [attribute, setAttribute] = useState("");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const controller = new AbortController();
    let dispose: (() => void) | undefined;
    new SafeContentFrame("docs-library", { sandbox: flags })
      .renderHtml(SANDBOX_HTML, container, { signal: controller.signal })
      .then((rendered) => {
        dispose = rendered.dispose;
        setAttribute(rendered.iframe.getAttribute("sandbox") ?? "");
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAttribute("The frame could not load");
      });
    return () => {
      controller.abort();
      dispose?.();
    };
  }, [flags]);

  const toggle = (flag: SandboxOption) =>
    setFlags((list) =>
      list.includes(flag)
        ? list.filter((item) => item !== flag)
        : [...list, flag],
    );

  return (
    <div className="text-foreground flex w-full max-w-xl flex-col gap-2">
      <fieldset className="flex flex-wrap gap-1">
        <legend className="text-muted-foreground mb-1 text-xs">
          Extra sandbox flags; allow-same-origin and allow-scripts are always on
        </legend>
        {FLAGS.map((flag) => (
          <button
            key={flag.value}
            type="button"
            aria-pressed={flags.includes(flag.value)}
            onClick={() => toggle(flag.value)}
            className={cn(
              "border-border/60 text-muted-foreground focus-visible:ring-foreground/20 rounded-full border px-2 py-0.5 font-mono text-[11px] outline-hidden focus-visible:ring-1",
              flags.includes(flag.value) &&
                "bg-foreground text-background border-transparent",
            )}
          >
            {flag.label}
          </button>
        ))}
      </fieldset>
      <div
        ref={containerRef}
        className="border-border/60 h-[104px] overflow-hidden rounded-xl border bg-white"
      />
      <p className={cn(field, mono, "rounded-lg px-2 py-1.5 break-all")}>
        sandbox=&quot;{attribute}&quot;
      </p>
    </div>
  );
}

// Lifecycle and errors

const LIFECYCLE_HTML = `<!doctype html>
<meta name="color-scheme" content="light dark" />
<style>body { margin: 0; padding: 12px 14px; font: 13px/1.4 system-ui, sans-serif; color: #1f2328; background: #fff; }</style>
<p style="margin:0">Rendered, until dispose() removes this iframe.</p>`;

type LifecycleEntry = {
  id: number;
  label: string;
  text: string;
  error: boolean;
};

const describe = (error: unknown) => {
  if (isShimLoadError(error))
    return `ShimLoadError ${error.code}: ${error.message}`;
  if (error instanceof DOMException) return `${error.name}: ${error.message}`;
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
};

export function SafeContentFrameLifecycleDemo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const scratchRef = useRef<HTMLDivElement>(null);
  const renderedRef = useRef<RenderedFrame | null>(null);
  const [mounted, setMounted] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [entries, setEntries] = useState<LifecycleEntry[]>([]);
  const nextId = useRef(0);

  const log = (label: string, text: string, error = false) =>
    setEntries((list) =>
      [{ id: nextId.current++, label, text, error }, ...list].slice(0, 12),
    );

  useEffect(
    () => () => {
      renderedRef.current?.dispose();
    },
    [],
  );

  const run = async (label: string, task: () => Promise<string>) => {
    setBusy(label);
    try {
      log(label, await task());
    } catch (error) {
      log(label, describe(error), true);
    } finally {
      setBusy(null);
    }
  };

  const render = () =>
    run("render", async () => {
      const container = containerRef.current;
      if (!container) throw new Error("No container");
      renderedRef.current?.dispose();
      const rendered = await new SafeContentFrame("docs-library").renderHtml(
        LIFECYCLE_HTML,
        container,
      );
      renderedRef.current = rendered;
      setMounted(true);
      await rendered.fullyLoadedPromiseWithTimeout(8000);
      return "Resolved, then fullyLoadedPromiseWithTimeout(8000) resolved";
    });

  const dispose = () =>
    run("dispose", async () => {
      renderedRef.current?.dispose();
      renderedRef.current = null;
      setMounted(false);
      return "The iframe is gone from the container";
    });

  const abort = () =>
    run("signal", async () => {
      const scratch = scratchRef.current;
      if (!scratch) throw new Error("No container");
      const controller = new AbortController();
      const pending = new SafeContentFrame("docs-library").renderHtml(
        LIFECYCLE_HTML,
        scratch,
        {
          signal: controller.signal,
        },
      );
      controller.abort(new DOMException("The user moved on", "AbortError"));
      await pending;
      return "Rendered before the abort";
    });

  const tightTimeout = () =>
    run("timeout", async () => {
      const scratch = scratchRef.current;
      if (!scratch) throw new Error("No container");
      const rendered = await new SafeContentFrame("docs-library").renderHtml(
        LIFECYCLE_HTML,
        scratch,
      );
      try {
        await rendered.fullyLoadedPromiseWithTimeout(1);
        return "Rendered within 1 ms";
      } finally {
        rendered.dispose();
      }
    });

  const missingShim = () =>
    run("shim", async () => {
      const scratch = scratchRef.current;
      if (!scratch) throw new Error("No container");
      const rendered = await new SafeContentFrame("docs-library", {
        unsafeShimDomain: "no-shim-here.invalid",
      }).renderHtml(LIFECYCLE_HTML, scratch, {
        signal: AbortSignal.timeout(5000),
      });
      try {
        await rendered.fullyLoadedPromiseWithTimeout(3000);
        return "Unexpectedly loaded";
      } finally {
        rendered.dispose();
      }
    });

  const badDomain = () =>
    run("options", async () => {
      new SafeContentFrame("docs-library", {
        unsafeShimDomain: "https://usercontent.example/",
      });
      return "Accepted";
    });

  const buttons: {
    label: string;
    action: () => Promise<void>;
    text: string;
  }[] = [
    {
      label: "render",
      action: render,
      text: mounted ? "Render again" : "Render",
    },
    { label: "dispose", action: dispose, text: "Dispose" },
    { label: "signal", action: abort, text: "Abort a render" },
    { label: "timeout", action: tightTimeout, text: "Wait 1 ms" },
    { label: "shim", action: missingShim, text: "Missing shim" },
    { label: "options", action: badDomain, text: "Invalid shim domain" },
  ];

  return (
    <div className="text-foreground @container flex w-full max-w-2xl flex-col gap-2">
      <div className="flex flex-wrap gap-1.5">
        {buttons.map((button) => (
          <button
            key={button.label}
            type="button"
            disabled={busy !== null || (button.label === "dispose" && !mounted)}
            onClick={() => void button.action()}
            className={cn(
              field,
              "focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs outline-hidden focus-visible:ring-1 disabled:opacity-50",
            )}
          >
            {busy === button.label ? "Working" : button.text}
          </button>
        ))}
      </div>
      <div className="grid gap-2 @lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
        <div
          ref={containerRef}
          className={cn(
            "border-border/60 text-muted-foreground relative flex h-[72px] items-center justify-center overflow-hidden rounded-xl border text-xs @lg:h-[188px]",
            mounted && "bg-white",
          )}
        >
          {!mounted && <span className="absolute">No frame mounted</span>}
        </div>
        <ol
          role="log"
          aria-label="Results"
          className="border-border/60 flex h-[150px] flex-col gap-1 overflow-y-auto rounded-xl border p-2 @lg:h-[188px]"
        >
          {entries.length === 0 && (
            <li className="text-muted-foreground p-1 text-xs">
              Each button runs one call and logs how it settled
            </li>
          )}
          {entries.map((entry) => (
            <li key={entry.id} className={cn(mono, "px-1 py-0.5 break-words")}>
              <span
                className={
                  entry.error
                    ? "text-red-600 dark:text-red-400"
                    : "text-muted-foreground"
                }
              >
                {entry.label}{" "}
              </span>
              {entry.text}
            </li>
          ))}
        </ol>
      </div>
      <div ref={scratchRef} aria-hidden className="h-0 overflow-hidden" />
    </div>
  );
}
