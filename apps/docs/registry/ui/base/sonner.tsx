"use client";

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ toastOptions, ...props }: ToasterProps) => {
  const { classNames: userClassNames, ...toastOptionsRest } =
    toastOptions ?? {};
  const { theme = "system" } = useTheme() as {
    theme: "light" | "dark" | "system";
  };

  return (
    <Sonner
      theme={theme}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4 text-green-600 dark:text-green-400" />
        ),
        info: <InfoIcon className="size-4 text-blue-600 dark:text-blue-400" />,
        warning: (
          <TriangleAlertIcon className="size-4 text-amber-600 dark:text-amber-400" />
        ),
        error: <OctagonXIcon className="text-destructive size-4" />,
        loading: (
          <Loader2Icon className="text-muted-foreground size-4 animate-spin" />
        ),
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "bg-background text-foreground border-border/60 dark:bg-popover flex w-(--width) items-center gap-2.5 rounded-[20px] border p-3.5 font-sans text-[13px] shadow-[0_16px_48px_-24px_rgb(0_0_0/0.25)] dark:shadow-[0_16px_48px_-24px_rgb(0_0_0/0.6)]",
          content: "flex min-w-0 flex-col gap-0.5",
          title: "text-[13px] leading-snug font-medium",
          description: "text-muted-foreground text-[12px] leading-snug",
          icon: "relative grid size-4 shrink-0 place-items-center",
          actionButton:
            "bg-foreground text-background focus-visible:ring-foreground/20 ms-auto h-6 shrink-0 rounded-full px-2.5 text-xs font-medium transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none hover:opacity-90 focus-visible:ring-1 active:scale-[0.96] motion-reduce:transition-none forced-colors:border",
          cancelButton:
            "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] focus-visible:ring-foreground/20 ms-auto h-6 shrink-0 rounded-full px-2.5 text-xs transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-1 motion-reduce:transition-none",
          closeButton:
            "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] focus-visible:ring-foreground/20 order-last ms-2 grid size-5 shrink-0 place-items-center rounded-full transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-1 motion-reduce:transition-none",
          ...userClassNames,
        },
        ...toastOptionsRest,
      }}
      {...props}
    />
  );
};

export { Toaster };
