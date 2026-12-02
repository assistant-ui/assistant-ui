"use client";

import { CalendarIcon, FileTextIcon, WrenchIcon } from "lucide-react";
import { defaultDirectiveFormatter } from "@assistant-ui/react";
import { createDirectiveText } from "@/components/assistant-ui/elements/directive-text";

const DirectiveText = createDirectiveText(defaultDirectiveFormatter, {
  iconMap: { tool: WrenchIcon, file: FileTextIcon, calendar: CalendarIcon },
});

const MESSAGES = [
  "Use :tool[Get Weather]{name=get_weather} to check today's forecast in Tokyo.",
  "Summarize :file[q3-report.pdf]{name=q3-report} and add the dates to :calendar[Team]{name=team}.",
];

export function DirectiveTextDemo() {
  return (
    <div className="flex w-full max-w-md flex-col items-end gap-3">
      {MESSAGES.map((text) => (
        <div
          key={text}
          className="bg-muted text-foreground rounded-2xl px-4 py-2.5 text-sm"
        >
          <DirectiveText text={text} />
        </div>
      ))}
    </div>
  );
}
