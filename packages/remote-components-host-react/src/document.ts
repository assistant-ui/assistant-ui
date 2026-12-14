import {
  cspMetaTag,
  networkCsp,
  prependHead,
  runtimeTag,
  type NetworkPolicy,
} from "@assistant-ui/remote-components-serve";

export type { NetworkPolicy };

/**
 * Prepares a document the host shows itself (the `html` prop, or SCF): the
 * CSP as a `<meta>` (there are no response headers), `<base href>`, and the
 * runtime inlined, all before the page's own content. `base`: the URL
 * relative references resolve against (a page fetched from a widget server
 * and shown from a blob URL).
 */
export async function prepareDocument(
  html: string,
  options: { network?: NetworkPolicy; base?: string } = {},
): Promise<string> {
  const { RUNTIME_SOURCE } =
    await import("@assistant-ui/remote-components-runtime/source");
  const base =
    options.base === undefined
      ? ""
      : `<base href="${options.base.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">`;
  // The runtime is inlined even when the page loads it by URL: the URL may
  // not load from here (mixed content from an https SCF origin, a CSP). The
  // runtime starts once; the page's tag is then a no-op.
  return prependHead(
    html,
    cspMetaTag(options.network) + base + runtimeTag({ inline: RUNTIME_SOURCE }),
  );
}

/** The `csp` attribute for a URL remote under `network` (CSP Embedded Enforcement), or undefined for the default. */
export function frameCsp(
  network: NetworkPolicy | undefined,
): string | undefined {
  return network === undefined || network === "public"
    ? undefined
    : networkCsp(network);
}
