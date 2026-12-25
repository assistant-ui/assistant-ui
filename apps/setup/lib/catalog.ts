"use client";

import { parseCatalog } from "setup-agent/internal";
import { useSyncExternalStore } from "react";
import { DOCS_URL } from "@/lib/config";

/** The install guide the agent reads for a product. */
export const installGuideUrl = (slug: string) =>
  `${DOCS_URL}/install.md?items=${encodeURIComponent(slug)}`;

const LOAD_TIMEOUT_MS = 10_000;

type CatalogState = Map<string, string> | undefined;

const listeners = new Set<() => void>();
let catalog: CatalogState;
let loading = false;

export const loadCatalog = async () => {
  if (catalog || loading) return;
  loading = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LOAD_TIMEOUT_MS);
  try {
    const response = await fetch(`${DOCS_URL}/catalog.md`, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      controller.abort();
      return;
    }
    const names = parseCatalog(await response.text());
    if (names.size === 0) return;
    catalog = names;
  } catch {
    return;
  } finally {
    clearTimeout(timeout);
    loading = false;
  }
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  void loadCatalog();
  return () => {
    listeners.delete(listener);
  };
};

/** The catalog's product names, `undefined` until it has been read. */
export const useCatalog = (): CatalogState =>
  useSyncExternalStore(
    subscribe,
    () => catalog,
    () => undefined,
  );
