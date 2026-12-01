import type { RegistryItem } from "../schema";

/** A preview the Library frames at /view/<key>; `label` names its tab when there are several. */
export type UiDemo = {
  key: string;
  label?: string;
  /** The same demo built on Radix, when it differs from the Base UI one. */
  radix?: string;
};

export type UiItem = RegistryItem & {
  type: "registry:ui";
  title: string;
  description: string;
  meta: {
    /** The group the item sits in on /design/components. */
    section: string;
    /** The file in packages/ui/src/components/react/ui/{base,radix}, or null when the item ships none of its own. */
    kit: string | null;
    /** The variants, each on Base UI and, when it differs, on Radix. */
    demos: UiDemo[];
  };
};

/** The UI components: the kit pieces /design/components shows, in its order. */
export const ui: UiItem[] = [
  {
    name: "button",
    type: "registry:ui",
    title: "Button",
    description:
      "The pressable object: thin, flat, and 8px round, in every weight a surface needs.",
    meta: {
      section: "Actions",
      kit: "button",
      demos: [
        {
          key: "design-button",
          label: "Default",
          radix: "design-button/radix",
        },
        {
          key: "design-button/sizes",
          label: "Sizes",
          radix: "design-button/sizes/radix",
        },
        {
          key: "design-button/icon",
          label: "Icon",
          radix: "design-button/icon/radix",
        },
      ],
    },
  },
  {
    name: "dropdown-menu",
    type: "registry:ui",
    title: "Dropdown Menu",
    description:
      "Actions behind a trigger: items, shortcuts, and separators on a quiet surface.",
    meta: {
      section: "Actions",
      kit: "dropdown-menu",
      demos: [
        {
          key: "design-dropdown-menu",
          label: "Default",
          radix: "design-dropdown-menu/radix",
        },
        {
          key: "design-dropdown-menu/checklist",
          label: "Checklist",
          radix: "design-dropdown-menu/checklist/radix",
        },
      ],
    },
  },
  {
    name: "input",
    type: "registry:ui",
    title: "Input",
    description: "A single-line field with a label, drawn with a hairline.",
    meta: {
      section: "Inputs",
      kit: "input",
      demos: [
        { key: "design-input", label: "Default", radix: "design-input/radix" },
        {
          key: "design-input/with-button",
          label: "With button",
          radix: "design-input/with-button/radix",
        },
      ],
    },
  },
  {
    name: "select",
    type: "registry:ui",
    title: "Select",
    description: "Pick one value from a list, with groups and sizes.",
    meta: {
      section: "Inputs",
      kit: "select",
      demos: [
        { key: "select", label: "Default", radix: "select/radix" },
        { key: "select/groups", label: "Groups", radix: "select/groups/radix" },
        { key: "select/sizes", label: "Sizes", radix: "select/sizes/radix" },
        {
          key: "select/placeholder",
          label: "Placeholder",
          radix: "select/placeholder/radix",
        },
        {
          key: "select/disabled-items",
          label: "Disabled items",
          radix: "select/disabled-items/radix",
        },
        {
          key: "select/disabled",
          label: "Disabled",
          radix: "select/disabled/radix",
        },
        {
          key: "select/scrollable",
          label: "Scrollable",
          radix: "select/scrollable/radix",
        },
      ],
    },
  },
  {
    name: "combobox",
    type: "registry:ui",
    title: "Combobox",
    description: "Type to filter, then pick: a select with a search field.",
    meta: {
      section: "Inputs",
      kit: "combobox",
      demos: [
        {
          key: "design-combobox",
          label: "Default",
          radix: "design-combobox/radix",
        },
        {
          key: "design-combobox/groups",
          label: "Groups",
          radix: "design-combobox/groups/radix",
        },
        {
          key: "design-combobox/states",
          label: "States",
          radix: "design-combobox/states/radix",
        },
      ],
    },
  },
  {
    name: "switch",
    type: "registry:ui",
    title: "Switch",
    description: "A binary control in two sizes; the only capsule in the kit.",
    meta: {
      section: "Inputs",
      kit: "switch",
      demos: [
        {
          key: "design-switch",
          label: "Default",
          radix: "design-switch/radix",
        },
        {
          key: "design-switch/sizes",
          label: "Sizes",
          radix: "design-switch/sizes/radix",
        },
      ],
    },
  },
  {
    name: "kbd",
    type: "registry:ui",
    title: "Kbd",
    description: "Keyboard keys as printed caps, for shortcuts and hints.",
    meta: {
      section: "Inputs",
      kit: "kbd",
      demos: [{ key: "design-kbd" }],
    },
  },
  {
    name: "badge",
    type: "registry:ui",
    title: "Badge",
    description: "A small label for status, categories, or metadata.",
    meta: {
      section: "Display",
      kit: "badge",
      demos: [
        { key: "badge", label: "Default", radix: "badge/radix" },
        { key: "badge/icons", label: "Icons", radix: "badge/icons/radix" },
        { key: "badge/links", label: "Links", radix: "badge/links/radix" },
        {
          key: "badge/animated",
          label: "Animated",
          radix: "badge/animated/radix",
        },
      ],
    },
  },
  {
    name: "avatar",
    type: "registry:ui",
    title: "Avatar",
    description: "People as initials or images, alone or stacked in groups.",
    meta: {
      section: "Display",
      kit: "avatar",
      demos: [
        {
          key: "design-avatar",
          label: "Default",
          radix: "design-avatar/radix",
        },
        {
          key: "design-avatar/sizes",
          label: "Sizes",
          radix: "design-avatar/sizes/radix",
        },
        {
          key: "design-avatar/badge",
          label: "Badge",
          radix: "design-avatar/badge/radix",
        },
      ],
    },
  },
  {
    name: "skeleton",
    type: "registry:ui",
    title: "Skeleton",
    description: "The loading shape of content that has a known layout.",
    meta: {
      section: "Display",
      kit: "skeleton",
      demos: [
        { key: "design-skeleton", label: "Default" },
        { key: "design-skeleton/card", label: "Card" },
      ],
    },
  },
  {
    name: "separator",
    type: "registry:ui",
    title: "Separator",
    description: "A hairline between things, horizontal or vertical.",
    meta: {
      section: "Display",
      kit: "separator",
      demos: [
        {
          key: "design-separator",
          label: "Default",
          radix: "design-separator/radix",
        },
      ],
    },
  },
  {
    name: "number-roll",
    type: "registry:ui",
    title: "Number Roll",
    description: "Numbers that roll to their next value instead of jumping.",
    meta: {
      section: "Display",
      kit: "number-roll",
      demos: [
        { key: "number-roll", label: "Default" },
        { key: "number-roll/compact", label: "Compact" },
        { key: "number-roll/format", label: "Format" },
        { key: "number-roll/live", label: "Live" },
      ],
    },
  },
  {
    name: "dot-matrix",
    type: "registry:ui",
    title: "Dot Matrix",
    description:
      "A dot-grid indicator for connecting, running, and settled states.",
    meta: {
      section: "Display",
      kit: "dot-matrix",
      demos: [
        { key: "dot-matrix", label: "Default" },
        { key: "dot-matrix/lifecycle", label: "Lifecycle" },
        { key: "dot-matrix/inline", label: "Inline" },
        { key: "dot-matrix/sizes", label: "Sizes" },
      ],
    },
  },
  {
    name: "diff-viewer",
    type: "registry:ui",
    title: "Diff Viewer",
    description: "Code changes as unified or split diffs, line by line.",
    meta: {
      section: "Display",
      kit: "diff-viewer",
      demos: [
        { key: "diff-viewer", label: "Unified" },
        { key: "diff-viewer/split", label: "Split" },
        { key: "diff-viewer/view-modes", label: "View modes" },
        { key: "diff-viewer/variants", label: "Variants" },
        { key: "diff-viewer/sizes", label: "Sizes" },
      ],
    },
  },
  {
    name: "scrollbar",
    type: "registry:ui",
    title: "Scrollbar",
    description:
      "A quiet overlay scrollbar for panes that keep their own scroll.",
    meta: {
      section: "Display",
      kit: null,
      demos: [{ key: "design-scrollbar" }],
    },
  },
  {
    name: "callout",
    type: "registry:ui",
    title: "Callout",
    description:
      "A quiet aside on a colored rule, for notes, warnings, and errors in prose.",
    meta: {
      section: "Display",
      kit: "callout",
      demos: [
        { key: "design-callout", label: "Default" },
        { key: "design-callout/titled", label: "Titled" },
      ],
    },
  },
  {
    name: "steps",
    type: "registry:ui",
    title: "Steps",
    description: "A numbered rail for processes that happen in order.",
    meta: {
      section: "Display",
      kit: "steps",
      demos: [{ key: "design-steps" }],
    },
  },
  {
    name: "code-block",
    type: "registry:ui",
    title: "Code Block",
    description:
      "Highlighted code on a field panel, with a title bar and a copy button.",
    meta: {
      section: "Display",
      kit: "code-block",
      demos: [
        { key: "design-code-block", label: "Default" },
        { key: "design-code-block/bare", label: "Bare" },
      ],
    },
  },
  {
    name: "command-tabs",
    type: "registry:ui",
    title: "Command Tabs",
    description:
      "One command in several dialects, with synced tabs and a copy button.",
    meta: {
      section: "Display",
      kit: "command-tabs",
      demos: [
        {
          key: "design-command-tabs",
          label: "Default",
          radix: "design-command-tabs/radix",
        },
        {
          key: "design-command-tabs/sync",
          label: "Synced",
          radix: "design-command-tabs/sync/radix",
        },
      ],
    },
  },
  {
    name: "table",
    type: "registry:ui",
    title: "Table",
    description:
      "A print-register data table with hairline rules and mono headers.",
    meta: {
      section: "Display",
      kit: "table",
      demos: [{ key: "design-table" }],
    },
  },
  {
    name: "definition-list",
    type: "registry:ui",
    title: "Definition List",
    description: "A spec sheet of terms and details, one hairline per row.",
    meta: {
      section: "Display",
      kit: "definition-list",
      demos: [{ key: "design-definition-list" }],
    },
  },
  {
    name: "dialog",
    type: "registry:ui",
    title: "Dialog",
    description: "A modal sheet for decisions that need the page to wait.",
    meta: {
      section: "Overlay",
      kit: "dialog",
      demos: [
        {
          key: "design-dialog",
          label: "Default",
          radix: "design-dialog/radix",
        },
      ],
    },
  },
  {
    name: "popover",
    type: "registry:ui",
    title: "Popover",
    description: "Anchored detail on demand, dismissed by clicking away.",
    meta: {
      section: "Overlay",
      kit: "popover",
      demos: [
        {
          key: "design-popover",
          label: "Default",
          radix: "design-popover/radix",
        },
      ],
    },
  },
  {
    name: "tooltip",
    type: "registry:ui",
    title: "Tooltip",
    description:
      "A short label that appears on hover and stays out of the way.",
    meta: {
      section: "Overlay",
      kit: "tooltip",
      demos: [
        {
          key: "design-tooltip",
          label: "Default",
          radix: "design-tooltip/radix",
        },
        {
          key: "design-tooltip/icon",
          label: "Icon",
          radix: "design-tooltip/icon/radix",
        },
      ],
    },
  },
  {
    name: "sheet",
    type: "registry:ui",
    title: "Sheet",
    description: "A panel that slides in from an edge for secondary flows.",
    meta: {
      section: "Overlay",
      kit: "sheet",
      demos: [
        { key: "design-sheet", label: "Default", radix: "design-sheet/radix" },
        {
          key: "design-sheet/sides",
          label: "Sides",
          radix: "design-sheet/sides/radix",
        },
      ],
    },
  },
  {
    name: "toast",
    type: "registry:ui",
    title: "Toast",
    description: "A passing message for outcomes: success, error, and undo.",
    meta: {
      section: "Overlay",
      kit: "sonner",
      demos: [
        { key: "design-toast", label: "Default" },
        {
          key: "design-toast/types",
          label: "Types",
        },
      ],
    },
  },
  {
    name: "tabs",
    type: "registry:ui",
    title: "Tabs",
    description: "Switch between views without leaving the page.",
    meta: {
      section: "Navigation",
      kit: "tabs",
      demos: [
        { key: "tabs", label: "Default", radix: "tabs/radix" },
        {
          key: "tabs/variants",
          label: "Variants",
          radix: "tabs/variants/radix",
        },
        { key: "tabs/icons", label: "Icons", radix: "tabs/icons/radix" },
        {
          key: "tabs/controlled",
          label: "Controlled",
          radix: "tabs/controlled/radix",
        },
        { key: "tabs/links", label: "Links", radix: "tabs/links/radix" },
      ],
    },
  },
  {
    name: "breadcrumb",
    type: "registry:ui",
    title: "Breadcrumb",
    description: "Where you are, as a path you can walk back up.",
    meta: {
      section: "Navigation",
      kit: "breadcrumb",
      demos: [
        {
          key: "design-breadcrumb",
          label: "Default",
          radix: "design-breadcrumb/radix",
        },
        {
          key: "design-breadcrumb/ellipsis",
          label: "Ellipsis",
          radix: "design-breadcrumb/ellipsis/radix",
        },
      ],
    },
  },
  {
    name: "accordion",
    type: "registry:ui",
    title: "Accordion",
    description: "Sections that expand one at a time, or all at once.",
    meta: {
      section: "Navigation",
      kit: "accordion",
      demos: [
        { key: "accordion", label: "Default", radix: "accordion/radix" },
        {
          key: "accordion/multiple",
          label: "Multiple",
          radix: "accordion/multiple/radix",
        },
        {
          key: "accordion/icons",
          label: "Icons",
          radix: "accordion/icons/radix",
        },
        {
          key: "accordion/controlled",
          label: "Controlled",
          radix: "accordion/controlled/radix",
        },
        { key: "accordion/faq", label: "FAQ", radix: "accordion/faq/radix" },
      ],
    },
  },
  {
    name: "collapsible",
    type: "registry:ui",
    title: "Collapsible",
    description: "One region that folds open and closed in place.",
    meta: {
      section: "Navigation",
      kit: "collapsible",
      demos: [
        {
          key: "design-collapsible",
          label: "Default",
          radix: "design-collapsible/radix",
        },
      ],
    },
  },
];
