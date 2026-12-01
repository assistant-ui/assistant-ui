import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type CalloutType =
  | "info"
  | "warn"
  | "warning"
  | "error"
  | "success"
  | "idea"
  | "tip"
  | "note";

const typeConfig = {
  info: {
    label: "Info",
    ruleClassName: "bg-blue-500/[0.06] dark:bg-blue-400/[0.08]",
    labelClassName: "text-blue-600 dark:text-blue-400",
  },
  note: {
    label: "Note",
    ruleClassName: "bg-blue-500/[0.06] dark:bg-blue-400/[0.08]",
    labelClassName: "text-blue-600 dark:text-blue-400",
  },
  tip: {
    label: "Tip",
    ruleClassName: "bg-blue-500/[0.06] dark:bg-blue-400/[0.08]",
    labelClassName: "text-blue-600 dark:text-blue-400",
  },
  warning: {
    label: "Warning",
    ruleClassName: "bg-amber-500/[0.08] dark:bg-amber-400/[0.08]",
    labelClassName: "text-amber-600 dark:text-amber-400",
  },
  error: {
    label: "Error",
    ruleClassName: "bg-destructive/[0.06] dark:bg-destructive/10",
    labelClassName: "text-destructive",
  },
  success: {
    label: "Success",
    ruleClassName: "bg-green-600/[0.06] dark:bg-green-500/[0.08]",
    labelClassName: "text-green-700 dark:text-green-400",
  },
  idea: {
    label: "Idea",
    ruleClassName: "bg-purple-500/[0.06] dark:bg-purple-400/[0.08]",
    labelClassName: "text-purple-600 dark:text-purple-400",
  },
};

function resolveType(type: CalloutType): keyof typeof typeConfig {
  if (type === "warn") return "warning";
  return type;
}

export interface CalloutProps extends Omit<ComponentProps<"div">, "title"> {
  type?: CalloutType;
  title?: ReactNode;
  children?: ReactNode;
}

export function Callout({
  type: inputType = "info",
  title,
  children,
  className,
  ...props
}: CalloutProps) {
  const config = typeConfig[resolveType(inputType)];

  return (
    <div
      className={cn(
        "not-prose my-4 rounded-2xl px-4 py-3 text-[13px] leading-relaxed forced-colors:border",
        config.ruleClassName,
        className,
      )}
      {...props}
    >
      <p
        className={cn(
          "font-mono text-[11px] font-medium tracking-tight",
          config.labelClassName,
        )}
      >
        {title ?? config.label}
      </p>
      <div className="[&_blockquote]:border-border/60 [&_code]:bg-foreground/[0.06] [&_kbd]:bg-foreground/[0.05] dark:[&_kbd]:bg-foreground/[0.08] mt-1 [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-s-2 [&_blockquote]:ps-3 [&_blockquote]:italic [&_code]:rounded-[5px] [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_kbd]:rounded-[5px] [&_kbd]:px-1 [&_kbd]:py-0.5 [&_kbd]:font-mono [&_kbd]:text-[11px] [&_li]:py-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:ps-4 [&_p+p]:mt-2 [&_strong]:font-semibold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:ps-4">
        {children}
      </div>
    </div>
  );
}
