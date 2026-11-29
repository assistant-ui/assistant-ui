"use client";

import { SyntaxHighlighter } from "@/components/assistant-ui/elements/shiki-highlighter";

const CODE = `export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const city = searchParams.get("city") ?? "Tokyo";
  const res = await fetch(\`https://api.weather.dev/v1/\${city}\`);
  return Response.json(await res.json());
}`;

export function ShikiHighlighterDemo() {
  return (
    <div className="w-full max-w-xl overflow-hidden rounded-lg">
      <div className="bg-muted-foreground/15 text-foreground dark:bg-muted-foreground/20 rounded-t-lg px-4 py-2 text-sm font-semibold">
        typescript
      </div>
      <SyntaxHighlighter language="typescript" code={CODE} />
    </div>
  );
}
