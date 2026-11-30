export type CreateTemplate = {
  name: string;
  title: string;
  description: string;
};

export type CreateItem = {
  /** `<section>/<slug>`, or `preview` for the overview page. */
  id: string;
  title: string;
  /** The registry or package name a reader searches by. */
  name: string;
  group: string;
  section: string;
  previewUrl: string;
  command: string | null;
  href: string | null;
};

export type CreateItemGroup = {
  name: string;
  items: CreateItem[];
};

export type CreateOverviewItem = {
  /** The id of the matching `CreateItem`. */
  id: string;
  title: string;
  /** The key `LibraryDemo` renders. */
  demo: string;
  wide: boolean;
  previewUrl: string;
};

export type CreateOverviewGroup = {
  name: string;
  items: CreateOverviewItem[];
};

export const PREVIEW_ITEM_ID = "preview";

export const PREVIEW_ITEM: CreateItem = {
  id: PREVIEW_ITEM_ID,
  title: "Preview",
  name: "preview",
  group: "",
  section: "",
  previewUrl: "/view/create",
  command: null,
  href: null,
};

export const CREATE_NAVIGATE_MESSAGE = "aui-create-navigate";

export type CreateNavigateMessage = {
  type: typeof CREATE_NAVIGATE_MESSAGE;
  item: string;
};

export const LOCKABLE_KEYS = [
  "baseColor",
  "tintAmount",
  "accent",
  "highlights",
  "radius",
  "font",
  "size",
] as const;

export type LockableKey = (typeof LOCKABLE_KEYS)[number];

export const DEFAULT_TEMPLATE = "default";
