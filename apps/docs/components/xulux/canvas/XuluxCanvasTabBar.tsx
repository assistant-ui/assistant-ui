"use client";

import type { ComponentType, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type CanvasTab = {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  disabled?: boolean;
};

type Props = {
  tabs: CanvasTab[];
  isLoading?: boolean;
  actions?: ReactNode;
};

const triggerClassName = cn(
  "group/tab-trigger h-full max-w-[min(240px,45vw)] min-w-0 shrink rounded-none border-0 px-2 text-xs transition-colors",
  "text-muted-foreground hover:text-foreground data-active:text-foreground",
  "data-active:bg-transparent dark:data-active:border-transparent dark:data-active:bg-transparent",
  "group-data-[orientation=horizontal]/tabs:after:inset-x-2 group-data-[orientation=horizontal]/tabs:after:bottom-0 data-active:after:opacity-100",
);

export function XuluxCanvasTabBar({ tabs, isLoading = false, actions }: Props) {
  return (
    <div className="border-foreground/10 flex h-9 shrink-0 items-center gap-2 border-b ps-1.5 pe-1.5">
      <TabsList
        variant="line"
        className="h-full max-w-full min-w-0 scrollbar-none gap-1 overflow-x-auto p-0 group-data-[orientation=horizontal]/tabs:h-full"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              disabled={tab.disabled}
              className={triggerClassName}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{tab.label}</span>
              {isLoading ? (
                <Loader2 className="text-muted-foreground hidden size-3 shrink-0 animate-spin group-data-active/tab-trigger:inline-block group-data-[state=active]/tab-trigger:inline-block" />
              ) : null}
            </TabsTrigger>
          );
        })}
      </TabsList>

      {actions ? (
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
