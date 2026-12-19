"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { XuluxTemplateCatalog } from "./types";

const EMPTY_CATALOG: XuluxTemplateCatalog = { categories: [], templates: [] };

export const XuluxTemplateCatalogContext = createContext<ReturnType<
  typeof useXuluxTemplateCatalogState
> | null>(null);

export function useXuluxTemplateCatalogState() {
  const [catalog, setCatalog] = useState<XuluxTemplateCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);

  const load = useCallback(() => {
    setRequested(true);
    setError(null);
  }, []);

  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();

    async function loadCatalog() {
      try {
        const templatesResponse = await fetch("/api/xulux/templates", {
          signal: controller.signal,
        });
        if (!templatesResponse.ok) {
          throw new Error(
            `Templates API failed with ${templatesResponse.status}`,
          );
        }

        const templatesCatalog =
          (await templatesResponse.json()) as XuluxTemplateCatalog;

        if (!controller.signal.aborted) setCatalog(templatesCatalog);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : String(err));
        setRequested(false);
      }
    }

    void loadCatalog();
    return () => controller.abort();
  }, [requested]);

  return useMemo(
    () => ({
      ...(catalog ?? EMPTY_CATALOG),
      isLoading: catalog === null && error === null,
      error,
      load,
    }),
    [catalog, error, load],
  );
}

export function useXuluxTemplateCatalog() {
  const catalog = useContext(XuluxTemplateCatalogContext);
  if (!catalog) {
    throw new Error("useXuluxTemplateCatalog requires XuluxTemplateProvider");
  }
  const { load } = catalog;
  useEffect(load, [load]);
  return catalog;
}
