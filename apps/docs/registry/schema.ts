export type RegistryItemType =
  | "registry:component"
  | "registry:example"
  | "registry:hook"
  | "registry:lib"
  | "registry:style"
  | "registry:ui";

export type RegistryItemFile = {
  path: string;
  type: RegistryItemType;
  /** Where the file lands in a project that installs the item. */
  target?: string;
  content?: string;
};

export type RegistryItemVariant = {
  label: string;
  /** The example that shows this variant. */
  name: string;
};

export type RegistryItemMeta = {
  /** The export of the example file that the preview renders. */
  export?: string;
  /** The address segment of the example's Library page. */
  slug?: string;
  variants?: RegistryItemVariant[];
  /** The example whose Library page lists this one as a variant. */
  variantOf?: string;
  /** The preview fills the frame instead of sitting in its center. */
  wide?: boolean;
  /** The preview plays a scripted story once and can be replayed. */
  replay?: boolean;
  connection?: string;
  /** The preview needs a runtime around it. */
  runtime?: boolean;
};

export type RegistryItemCssVars = {
  theme?: Record<string, string>;
  light?: Record<string, string>;
  dark?: Record<string, string>;
};

export type RegistryItem = {
  name: string;
  type: RegistryItemType;
  title?: string;
  description?: string;
  dependencies?: string[];
  devDependencies?: string[];
  registryDependencies?: string[];
  files: RegistryItemFile[];
  cssVars?: RegistryItemCssVars;
  css?: Record<string, unknown>;
  categories?: string[];
  meta?: RegistryItemMeta;
};

export type Registry = {
  name: string;
  homepage: string;
  items: RegistryItem[];
};
