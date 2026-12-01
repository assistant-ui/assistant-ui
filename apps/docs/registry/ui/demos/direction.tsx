"use client";

import { useState } from "react";
import { DirectionProvider } from "@/components/ui/direction";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/ui/base/tabs";
import { Button } from "@/registry/ui/base/button";

const COPY = {
  ltr: {
    label: "English",
    tabs: ["Chat", "Files", "Settings"],
    body: "Your conversations appear here.",
  },
  rtl: {
    label: "العربية",
    tabs: ["المحادثة", "الملفات", "الإعدادات"],
    body: "تظهر محادثاتك هنا.",
  },
} as const;

export function DirectionDemo() {
  const [dir, setDir] = useState<"ltr" | "rtl">("rtl");
  const copy = COPY[dir];

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-6">
      <div className="flex gap-2">
        {(["ltr", "rtl"] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={dir === value ? "default" : "outline"}
            aria-pressed={dir === value}
            onClick={() => setDir(value)}
          >
            {COPY[value].label}
          </Button>
        ))}
      </div>
      <DirectionProvider direction={dir}>
        <div dir={dir} className="w-full">
          <Tabs defaultValue="0">
            <TabsList>
              {copy.tabs.map((tab, i) => (
                <TabsTrigger key={tab} value={String(i)}>
                  {tab}
                </TabsTrigger>
              ))}
            </TabsList>
            {copy.tabs.map((tab, i) => (
              <TabsContent
                key={tab}
                value={String(i)}
                className="p-4 text-[13px]"
              >
                {copy.body}
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </DirectionProvider>
    </div>
  );
}
