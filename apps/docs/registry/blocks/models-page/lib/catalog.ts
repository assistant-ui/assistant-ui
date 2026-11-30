import type { Catalog } from "@/registry/blocks/full-chat/lib/modelpedia";
import { createStore, useStore } from "@/registry/blocks/full-chat/lib/store";

export type CatalogState =
  | { status: "idle" | "loading" | "error" }
  | { status: "ready"; catalog: Catalog };

/** Modelpedia's models, loaded once when the model settings open. */
const store = createStore<CatalogState>({ status: "idle" });

export function loadCatalog() {
  const current = store.get();
  if (current.status === "loading" || current.status === "ready") return;
  store.set({ status: "loading" });
  fetch("/view/blocks/full-chat/api/models")
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json() as Promise<Catalog>;
    })
    .then(
      (catalog) => store.set({ status: "ready", catalog }),
      () => store.set({ status: "error" }),
    );
}

export const useCatalog = () => useStore(store);
