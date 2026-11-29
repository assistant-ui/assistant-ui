import {
  ghostButton,
  inkButton,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

/** The Elements' round ghost button, sized for an icon. */
export const iconButton = cn(ghostButton, "size-8 [&_svg]:size-4");

/** The ghost button with a label. */
export const textButton = cn(
  ghostButton,
  "h-8 gap-1.5 px-3 text-[13px] font-medium [&_svg]:size-3.5",
);

/** The solid primary action. */
export const primaryButton = cn(
  inkButton,
  "flex h-8 items-center rounded-full px-3.5 text-xs font-medium",
);

/** The quiet action beside a primary one. */
export const quietButton =
  "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 h-8 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,scale] duration-150 active:scale-[0.96]";

/** A list row, like the Thread list element's. */
export const rowButton =
  "flex w-full min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-start text-[13.5px] transition-colors outline-none focus-visible:bg-foreground/[0.06]";
