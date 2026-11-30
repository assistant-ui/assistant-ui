import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  ACCENT_FILL,
  ACCENT_STROKE,
  DIM,
  DOT,
  FAINT,
  GlyphSvg,
  SOLID,
  WindowChrome,
  motion,
} from "../skills/glyph-kit";

/** Lines of text with a highlight sweeping across the last. */
function GlyphShimmer() {
  return (
    <GlyphSvg>
      <path d="M5 7.5H27" className={FAINT} />
      <path d="M5 12H23" className={FAINT} />
      <path d="M5 16.5H25" className={DIM} />
      <path
        {...motion("shift", 0, { "--glyph-dx": "11px" })}
        d="M6 16.5H13"
        className={cn("[stroke-width:2]", ACCENT_STROKE)}
      />
    </GlyphSvg>
  );
}

/** Theme swatches beside the vocabulary they color. */
function GlyphGenerativeStyle() {
  return (
    <GlyphSvg>
      <rect
        {...motion("pop")}
        x="4.5"
        y="4"
        width="6"
        height="4.5"
        rx="1.2"
        className={cn(SOLID, ACCENT_FILL)}
      />
      <rect
        {...motion("pop", 90)}
        x="4.5"
        y="10"
        width="6"
        height="4.5"
        rx="1.2"
        className={DIM}
      />
      <rect
        {...motion("pop", 180)}
        x="4.5"
        y="16"
        width="6"
        height="4.5"
        rx="1.2"
        className={FAINT}
      />
      <path
        {...motion("draw", 120)}
        pathLength={100}
        d="M14.5 6.25H27"
        className={DIM}
      />
      <path
        {...motion("draw", 210)}
        pathLength={100}
        d="M14.5 12.25H24"
        className={DIM}
      />
      <path
        {...motion("draw", 300)}
        pathLength={100}
        d="M14.5 18.25H26"
        className={FAINT}
      />
    </GlyphSvg>
  );
}

/** A sheet copied onto another, and the check that it was. */
function GlyphCopy() {
  return (
    <GlyphSvg>
      <rect x="6" y="3.5" width="11" height="13" rx="1.8" className={FAINT} />
      <g {...motion("settle")}>
        <rect
          x="10.5"
          y="7.5"
          width="11"
          height="13"
          rx="1.8"
          className="fill-background"
        />
      </g>
      <path d="M13 11.5H19M13 14.5H17" className={DIM} />
      <path
        {...motion("draw", 180)}
        pathLength={100}
        d="M23.5 15L25.4 16.9L28.5 13.2"
        className={ACCENT_STROKE}
      />
    </GlyphSvg>
  );
}

/** A file turned into an image the page can show. */
function GlyphAttachmentSrc() {
  return (
    <GlyphSvg>
      <path d="M4 5.5H9L11.5 8V18.5H4Z" className={DIM} />
      <path d="M9 5.5V8H11.5" className={FAINT} />
      <path
        {...motion("draw")}
        pathLength={100}
        d="M13.5 12H17.5M16 10.5L17.5 12L16 13.5"
        className={DIM}
      />
      <rect x="19.5" y="5.5" width="9" height="13" rx="1.6" />
      <circle {...motion("pop", 160)} cx="22.6" cy="9" r="1" className={DOT} />
      <path
        {...motion("draw", 220)}
        pathLength={100}
        d="M19.5 16.5L22.5 13.5L25 15.5L28.5 12.5"
        className={ACCENT_STROKE}
      />
    </GlyphSvg>
  );
}

/** Two class lists merged into one. */
function GlyphClassNames() {
  return (
    <GlyphSvg>
      <path d="M4 7.5H10" className={DIM} />
      <path d="M4 16.5H10" className={DIM} />
      <path
        {...motion("draw")}
        pathLength={100}
        d="M10 7.5C14 7.5 14.5 12 18 12"
        className={FAINT}
      />
      <path
        {...motion("draw", 80)}
        pathLength={100}
        d="M10 16.5C14 16.5 14.5 12 18 12"
        className={FAINT}
      />
      <path
        {...motion("draw", 200)}
        pathLength={100}
        d="M18 12H28"
        className={cn("[stroke-width:1.6]", ACCENT_STROKE)}
      />
    </GlyphSvg>
  );
}

/** A value held between the bounds it may reach. */
function GlyphRange() {
  return (
    <GlyphSvg>
      <path d="M4 12H28" className={FAINT} />
      <path d="M8.5 8V16M23.5 8V16" className={DIM} />
      <path d="M8.5 12H19" className={DIM} />
      <circle
        {...motion("shift", 0, { "--glyph-dx": "4.5px" })}
        cx="19"
        cy="12"
        r="2"
        className={cn(SOLID, ACCENT_FILL)}
      />
    </GlyphSvg>
  );
}

/** A long run of tokens written short, as a count with its unit. */
function GlyphTokens() {
  return (
    <GlyphSvg>
      <path
        {...motion("march")}
        d="M4 7H28"
        className={cn("[stroke-dasharray:1.5_2]", DIM)}
      />
      <path
        {...motion("draw", 120)}
        pathLength={100}
        d="M4 17H12"
        className={cn("[stroke-width:1.6]", ACCENT_STROKE)}
      />
      <g {...motion("rise", 200)}>
        <path d="M15 13.5V20.5M15 18L18.5 14.5M16.4 16.8L18.7 20.5" />
      </g>
    </GlyphSvg>
  );
}

/** A link passed through a shield before it can be followed. */
function GlyphHref() {
  return (
    <GlyphSvg>
      <path d="M4 9H12" className={DIM} />
      <path
        {...motion("draw")}
        pathLength={100}
        d="M4 13.5H10"
        className={DIM}
      />
      <path d="M4 15.5H10" className={FAINT} />
      <path d="M20.5 4.5L26.5 6.5V11.5C26.5 15.3 24 18.2 20.5 19.5C17 18.2 14.5 15.3 14.5 11.5V6.5Z" />
      <path
        {...motion("draw", 160)}
        pathLength={100}
        d="M18 12L19.9 13.9L23.2 10.2"
        className={ACCENT_STROKE}
      />
    </GlyphSvg>
  );
}

/** Tasks in their states: done, working, waiting. */
function GlyphTask() {
  return (
    <GlyphSvg>
      <path d="M4.5 6.5L5.8 7.8L8 5.3" className={DIM} />
      <path d="M11 6.5H24" className={DIM} />
      <path
        {...motion("draw")}
        pathLength={100}
        d="M6.25 10.5A1.75 1.75 0 1 1 4.5 12.25"
        className={ACCENT_STROKE}
      />
      <path
        {...motion("draw", 90)}
        pathLength={100}
        d="M11 12.25H21"
        className={DIM}
      />
      <circle cx="6.25" cy="18" r="1.75" className={FAINT} />
      <path
        {...motion("draw", 180)}
        pathLength={100}
        d="M11 18H18"
        className={FAINT}
      />
      <path d="M24 12.25H27.5" className={FAINT} />
    </GlyphSvg>
  );
}

/** One usage reading shared by every part, reset when the key changes. */
function GlyphContextDisplay() {
  return (
    <GlyphSvg>
      <circle cx="7" cy="12" r="2.5" className={ACCENT_STROKE} />
      <path
        {...motion("draw")}
        pathLength={100}
        d="M9.5 12C13 12 13 6.5 16.5 6.5"
        className={FAINT}
      />
      <path
        {...motion("draw", 80)}
        pathLength={100}
        d="M9.5 12C13 12 13 17.5 16.5 17.5"
        className={FAINT}
      />
      <path d="M17 6.5H23" className={DIM} />
      <path d="M17 17.5H21" className={DIM} />
      <g {...motion("tilt", 160)}>
        <path d="M28 10.5A2.6 2.6 0 1 0 28.2 14" className={DIM} />
        <path d="M28.2 8.6V10.7H26.1" className={DIM} />
      </g>
    </GlyphSvg>
  );
}

/** Usage against the window, and the counts it is made of. */
function GlyphContextUsage() {
  return (
    <GlyphSvg>
      <rect x="4" y="5" width="24" height="4" rx="2" className={FAINT} />
      <path
        {...motion("draw")}
        pathLength={100}
        d="M6 7H19"
        className={cn("[stroke-width:2]", ACCENT_STROKE)}
      />
      <circle cx="5.5" cy="14" r="0.75" className={DOT} />
      <circle cx="5.5" cy="18.5" r="0.75" className={DOT} />
      <circle cx="17.5" cy="14" r="0.75" className={DOT} />
      <circle cx="17.5" cy="18.5" r="0.75" className={DOT} />
      <path
        {...motion("draw", 120)}
        pathLength={100}
        d="M8 14H13M8 18.5H12"
        className={DIM}
      />
      <path
        {...motion("draw", 200)}
        pathLength={100}
        d="M20 14H25M20 18.5H24"
        className={DIM}
      />
    </GlyphSvg>
  );
}

/** A server list whose focus lands on the next row when one is removed. */
function GlyphMcpConfig() {
  return (
    <GlyphSvg>
      <WindowChrome y={3} height={18} />
      <rect x="6" y="10" width="20" height="3.5" rx="1" className={FAINT} />
      <rect
        {...motion("drop")}
        x="5"
        y="15"
        width="22"
        height="4.5"
        rx="1.4"
        className={ACCENT_STROKE}
      />
      <path d="M8 17.25H17" className={DIM} />
      <circle cx="23.5" cy="17.25" r="0.75" className={DOT} />
    </GlyphSvg>
  );
}

/** A modal resized from its corner and kept to the size it was given. */
function GlyphModalSize() {
  return (
    <GlyphSvg>
      <rect
        x="4.5"
        y="3.5"
        width="23.5"
        height="17"
        rx="2"
        className={cn("[stroke-dasharray:2_2]", FAINT)}
      />
      <g {...motion("settle", 120)}>
        <rect x="10" y="8" width="18" height="12.5" rx="2" />
        <path d="M14 12.5H23" className={DIM} />
        <path d="M14 15.5H20" className={FAINT} />
      </g>
      <g
        {...motion("shift", 0, { "--glyph-dx": "-3px", "--glyph-dy": "-3px" })}
      >
        <path d="M8 9.5V6H11.5" className={ACCENT_STROKE} />
      </g>
    </GlyphSvg>
  );
}

/** A chosen model and the effort it supports. */
function GlyphModelSelection() {
  return (
    <GlyphSvg>
      <path d="M5 5.5L6.3 6.8L8.5 4.3" className={ACCENT_STROKE} />
      <path d="M11 5.5H24" className={DIM} />
      <circle cx="6.5" cy="10.5" r="0.75" className={DOT} />
      <path d="M11 10.5H21" className={FAINT} />
      <rect x="4.5" y="14.5" width="23" height="5.5" rx="1.6" className={DIM} />
      <path d="M12.2 14.5V20M19.8 14.5V20" className={FAINT} />
      <rect
        {...motion("shift", 0, { "--glyph-dx": "-7.6px" })}
        x="13.6"
        y="15.9"
        width="4.8"
        height="2.7"
        rx="1"
        className={cn(SOLID, ACCENT_FILL)}
      />
    </GlyphSvg>
  );
}

/** Braces around a rule: any stylesheet. */
function GlyphStyleFallback() {
  return (
    <GlyphSvg>
      <path d="M9 4.5C6.5 4.5 7.5 11 5 12C7.5 13 6.5 19.5 9 19.5" />
      <path d="M23 4.5C25.5 4.5 24.5 11 27 12C24.5 13 25.5 19.5 23 19.5" />
      <path
        {...motion("draw")}
        pathLength={100}
        d="M12 9.5H20"
        className={DIM}
      />
      <path
        {...motion("draw", 100)}
        pathLength={100}
        d="M12 14.5H18"
        className={ACCENT_STROKE}
      />
    </GlyphSvg>
  );
}

/** State that hooks onto a component: any hook. */
function GlyphHookFallback() {
  return (
    <GlyphSvg>
      <rect x="4" y="5" width="12" height="14" rx="2" className={DIM} />
      <path d="M7 10H13M7 13.5H11" className={FAINT} />
      <g {...motion("rise")}>
        <path
          d="M23.5 5V14.5A3.5 3.5 0 0 1 16.5 14.5V13"
          className={ACCENT_STROKE}
        />
      </g>
      <circle cx="23.5" cy="4.5" r="1" className={DOT} />
    </GlyphSvg>
  );
}

/** A function call taking a value: any helper. */
function GlyphHelperFallback() {
  return (
    <GlyphSvg>
      <path d="M11 4.5C8 7.5 8 16.5 11 19.5" />
      <path d="M21 4.5C24 7.5 24 16.5 21 19.5" />
      <circle
        {...motion("pop")}
        cx="16"
        cy="12"
        r="2"
        className={cn(SOLID, ACCENT_FILL)}
      />
    </GlyphSvg>
  );
}

const UTILITY_GLYPHS: Record<string, () => ReactNode> = {
  "shimmer-style": GlyphShimmer,
  "generative-ui-style": GlyphGenerativeStyle,
  "use-copy-to-clipboard": GlyphCopy,
  "use-attachment-src": GlyphAttachmentSrc,
  utils: GlyphClassNames,
  "elements-range": GlyphRange,
  "elements-tokens": GlyphTokens,
  "elements-href": GlyphHref,
  "elements-task": GlyphTask,
  "elements-context-display-state": GlyphContextDisplay,
  "elements-context-usage": GlyphContextUsage,
  "elements-mcp-config-state": GlyphMcpConfig,
  "elements-modal-size": GlyphModalSize,
  "elements-model-selection": GlyphModelSelection,
};

function fallbackFor(name: string) {
  if (name.endsWith("-style")) return GlyphStyleFallback;
  if (name.startsWith("use-")) return GlyphHookFallback;
  return GlyphHelperFallback;
}

export function UtilityGlyph({ name }: { name: string }) {
  const Glyph = UTILITY_GLYPHS[name] ?? fallbackFor(name);
  return <Glyph />;
}
