// The same shape as the elements registry (components/pages/elements/registry):
// sections of entries, metadata only. Each demo loads from `demos.tsx` by
// library and slug, as elements load theirs from `element-demos.tsx`.
export interface UiLibEntry {
  slug: string;
  title: string;
  description: string;
  wide?: boolean;
  /** Gives the demo on its page a taller canvas. */
  tall?: boolean;
  /** Removes the outer canvas padding so scrollable blocks fill the frame edge to edge. */
  flush?: boolean;
}

export interface UiLibSection {
  label: string;
  description: string;
  elements: UiLibEntry[];
}

export interface UiLibRegistry {
  sections: UiLibSection[];
}
