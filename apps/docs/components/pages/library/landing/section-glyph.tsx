import type { CSSProperties, ReactNode } from "react";
import { NavGlyph } from "@/components/shared/nav-glyph";
import type { LibrarySectionSlug } from "@/lib/registry";
import { cn } from "@/lib/utils";

/*
 * Components, Examples and Packages use the site header's glyphs. Utilities
 * and Skills are drawn in the same grammar: a 32 by 24 line drawing with one
 * accented part. A glyph animates inside a link that carries
 * `data-nav-glyph-motion` and the `group/navlink` class.
 */

const ACCENT_STROKE =
  "transition-colors duration-200 group-hover/navlink:stroke-blue-500 group-focus-visible/navlink:stroke-blue-500";
const FAINT = "stroke-foreground/15";
const DIM = "stroke-foreground/25";

function motion(
  kind: "draw" | "shift",
  delay = 0,
  vars: Record<`--glyph-${string}`, string> = {},
) {
  return {
    "data-glyph-motion": kind,
    style: { "--glyph-delay": `${delay}ms`, ...vars } as CSSProperties,
  };
}

function GlyphTile({ children }: { children: ReactNode }) {
  return (
    <span className="border-foreground/10 bg-background rounded-document grid size-11 shrink-0 place-items-center border">
      <svg
        viewBox="0 0 32 24"
        aria-hidden
        className="stroke-foreground/40 h-6 w-8 overflow-visible fill-none [stroke-width:1.25] [stroke-linecap:round] [stroke-linejoin:round]"
      >
        {children}
      </svg>
    </span>
  );
}

function GlyphUtilities() {
  const sliders: Array<[y: number, x: number, dx: string]> = [
    [6.5, 11, "3px"],
    [12, 21, "-4px"],
    [17.5, 14, "3px"],
  ];
  return (
    <GlyphTile>
      {sliders.map(([y, x, dx], index) => (
        <g key={y}>
          <path d={`M4 ${y}H28`} className={FAINT} />
          <circle
            {...motion("shift", index * 60, { "--glyph-dx": dx })}
            cx={x}
            cy={y}
            r="2"
            className={cn("fill-background", index === 1 && ACCENT_STROKE)}
          />
        </g>
      ))}
    </GlyphTile>
  );
}

function GlyphSkills() {
  return (
    <GlyphTile>
      <rect x="8" y="3" width="16" height="18" rx="2" className={DIM} />
      <path
        {...motion("draw")}
        pathLength={100}
        d="M11.5 7.5H20.5"
        className={DIM}
      />
      <path
        {...motion("draw", 80)}
        pathLength={100}
        d="M11.5 11H18"
        className={DIM}
      />
      <path
        {...motion("draw", 200)}
        pathLength={100}
        d="M11.5 16.2l1.9 1.8 3.6-3.8"
        className={ACCENT_STROKE}
      />
    </GlyphTile>
  );
}

export function SectionGlyph({ section }: { section: LibrarySectionSlug }) {
  if (section === "components") return <NavGlyph kind="elements" />;
  if (section === "blocks") return <NavGlyph kind="playground" />;
  if (section === "examples") return <NavGlyph kind="examples" />;
  if (section === "packages") return <NavGlyph kind="packages" />;
  if (section === "utilities") return <GlyphUtilities />;
  return <GlyphSkills />;
}
