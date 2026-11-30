import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { cacheLife } from "next/cache";
import { getLibraryCategories, getLibraryItems } from "@/lib/registry";
import type { CreateComponentGroup, CreateTemplate } from "./create-types";

const TEMPLATE_COMMAND = /^npx assistant-ui@latest create -t ([a-z0-9-]+)$/;
const ADD_COMMAND = /^npx assistant-ui@latest add ([a-zA-Z0-9-/]+)$/;

/** Where each project name sits in the CLI's PROJECT_METADATA, which is the order its picker shows. */
async function getCliOrder(): Promise<string[]> {
  const cli = await fs
    .readFile(
      path.join(
        /* turbopackIgnore: true */ process.cwd(),
        "..",
        "..",
        "packages",
        "cli",
        "src",
        "commands",
        "create.ts",
      ),
      "utf8",
    )
    .catch(() => "");
  return [...cli.matchAll(/\bname: "([^"]+)",\s*label:/g)].map(
    ([, name]) => name!,
  );
}

export async function getCreateOptions(): Promise<{
  templates: CreateTemplate[];
  components: CreateComponentGroup[];
}> {
  "use cache";
  cacheLife("max");

  const order = await getCliOrder();
  const rank = (name: string) => {
    const index = order.indexOf(name);
    return index === -1 ? order.length : index;
  };

  const templates = (await getLibraryItems("examples"))
    .flatMap((item): CreateTemplate[] => {
      const name = TEMPLATE_COMMAND.exec(item.command ?? "")?.[1];
      return name
        ? [{ name, title: item.title, description: item.description }]
        : [];
    })
    .sort((a, b) => rank(a.name) - rank(b.name));

  const components = (await getLibraryCategories("components"))
    .map((category): CreateComponentGroup => ({
      name: category.name,
      items: category.items.flatMap((item) => {
        const name = ADD_COMMAND.exec(item.command ?? "")?.[1];
        return name ? [{ name, title: item.title }] : [];
      }),
    }))
    .filter((group) => group.items.length > 0);

  return { templates, components };
}
