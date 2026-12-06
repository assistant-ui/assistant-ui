import type * as PageTree from "fumadocs-core/page-tree";
import { toClientPageTree } from "@/components/pages/docs/layout/client-page-tree";
import {
  DocsRootLayoutClient,
  type DocsRootLayoutClientProps,
} from "@/components/pages/docs/layout/docs-root-layout-client";

type DocsRootLayoutProps = Omit<DocsRootLayoutClientProps, "tree"> & {
  tree: PageTree.Root;
};

// A server component, so the full page tree stays on the server: only the
// tree toClientPageTree trims is serialized for the browser.
export function DocsRootLayout({ tree, ...props }: DocsRootLayoutProps) {
  return <DocsRootLayoutClient {...props} tree={toClientPageTree(tree)} />;
}
