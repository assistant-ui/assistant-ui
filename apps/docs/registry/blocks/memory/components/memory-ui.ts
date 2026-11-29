import { ghostButton } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

/** The Elements' round ghost button, sized for an icon. */
export const iconButton = cn(ghostButton, "size-8 [&_svg]:size-4");

/** The Elements' ghost button with a label. */
export const textButton = cn(
  ghostButton,
  "h-8 gap-1.5 px-3 text-[13px] font-medium [&_svg]:size-3.5",
);
