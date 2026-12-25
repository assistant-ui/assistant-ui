import { agentTools } from "./products/agent-tools";
import { assistantUi } from "./products/assistant-ui";
import { cloud } from "./products/cloud";
import { ELEMENT_PRODUCTS } from "./products/elements";
import { GUIDE_PRODUCTS } from "./products/guides";
import { reactApp } from "./products/react-app";
import { safeContentFrame } from "./products/safe-content-frame";
import { generativeFrame } from "./products/generative-frame";
import type { CatalogItem, CatalogProduct } from "./types";

export type { CatalogInstallStep, CatalogItem, CatalogProduct } from "./types";

/** The products with a page under /components, in the order the page lists them. */
export const CATALOG: readonly CatalogProduct[] = [
  assistantUi,
  cloud,
  agentTools,
];

/** Everything a setup session can install, in install order. */
export const CATALOG_ITEMS: readonly CatalogItem[] = [
  reactApp,
  ...CATALOG,
  safeContentFrame,
  generativeFrame,
  ...GUIDE_PRODUCTS,
  ...ELEMENT_PRODUCTS,
];

const bySlug = new Map(CATALOG_ITEMS.map((item) => [item.slug, item]));

export const getProduct = (slug: string): CatalogProduct | undefined =>
  CATALOG.find((product) => product.slug === slug);

export const getCatalogItem = (slug: string): CatalogItem | undefined =>
  bySlug.get(slug);

/** Keeps catalog order and drops unknown or repeated slugs. */
export const resolveProducts = (
  slugs: readonly string[],
): readonly CatalogItem[] =>
  CATALOG_ITEMS.filter((product) => slugs.includes(product.slug));

export const CATALOG_KIND_LABELS: Record<CatalogProduct["kind"], string> = {
  library: "Library",
  service: "Service",
};

export const formatMinutes = ([low, high]: readonly [number, number]) =>
  low === high ? `${low} min` : `${low}–${high} min`;
