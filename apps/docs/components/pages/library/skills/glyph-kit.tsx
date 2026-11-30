import type { CSSProperties, ReactNode } from "react";

// Each glyph is a 32 by 24 line drawing whose accent and motion play while its
// `group/navlink` card, marked `data-nav-glyph-motion`, is hovered or focused;
// the `[data-glyph-motion]` keyframes live in styles/animate.css.

export const ACCENT_STROKE =
  "transition-colors duration-200 group-hover/navlink:stroke-blue-500 group-focus-visible/navlink:stroke-blue-500";

export const ACCENT_FILL =
  "transition-colors duration-200 group-hover/navlink:fill-blue-500 group-focus-visible/navlink:fill-blue-500";

export const FAINT = "stroke-foreground/15";

export const DIM = "stroke-foreground/25";

export const SOLID = "fill-foreground/35 stroke-none";

export const DOT = "fill-foreground/30 stroke-none";

type GlyphMotion =
  | "draw"
  | "pop"
  | "march"
  | "drop"
  | "settle"
  | "shift"
  | "tilt"
  | "rise"
  | "blink";

export function motion(
  kind: GlyphMotion,
  delay = 0,
  vars: Record<`--glyph-${string}`, string> = {},
) {
  return {
    "data-glyph-motion": kind,
    style: { "--glyph-delay": `${delay}ms`, ...vars } as CSSProperties,
  };
}

export function GlyphSvg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 32 24"
      aria-hidden
      className="stroke-foreground/40 h-6 w-8 overflow-visible fill-none [stroke-width:1.25] [stroke-linecap:round] [stroke-linejoin:round]"
    >
      {children}
    </svg>
  );
}

export function WindowChrome({
  y = 3.5,
  height = 17,
}: {
  y?: number;
  height?: number;
}) {
  return (
    <>
      <rect x="3" y={y} width="26" height={height} rx="2" className={DIM} />
      <path d={`M3 ${y + 4}H29`} className={FAINT} />
      <circle cx="5.6" cy={y + 2} r="0.75" className={DOT} />
      <circle cx="7.9" cy={y + 2} r="0.75" className={DOT} />
    </>
  );
}
