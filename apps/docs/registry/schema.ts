/** The shape of a shadcn registry and its items, as `shadcn/schema` defines it. */
export type RegistryItemType =
  | "registry:block"
  | "registry:component"
  | "registry:example"
  | "registry:file"
  | "registry:hook"
  | "registry:item"
  | "registry:lib"
  | "registry:page"
  | "registry:ui";

export type RegistryItemFile = {
  path: string;
  type: RegistryItemType;
  /** Where the file lands in a project; components, libs and hooks default to their folder. */
  target?: string;
};

export type RegistryItem = {
  name: string;
  type: RegistryItemType;
  title?: string;
  description?: string;
  /** npm packages the item installs. */
  dependencies?: string[];
  /** Registry items the item installs: shadcn/ui by name, assistant-ui by URL. */
  registryDependencies?: string[];
  files?: RegistryItemFile[];
  categories?: string[];
  meta?: Record<string, unknown>;
};

export type Registry = {
  name: string;
  homepage: string;
  items: RegistryItem[];
};
