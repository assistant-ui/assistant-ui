import { ghostButton } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

/** The Elements' round ghost button, sized for an icon. */
export const iconButton = cn(ghostButton, "size-8 [&_svg]:size-4");
