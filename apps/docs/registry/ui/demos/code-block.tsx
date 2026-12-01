"use client";

import { CodeBlock } from "@/registry/ui/base/code-block";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function CodeBlockDemo() {
  return (
    <div className={frame}>
      <CodeBlock title="debounce.ts" className="my-0 w-full max-w-xl">
        <pre>
          <code className="text-foreground/80 block text-[12.5px]">
            <span className="line">
              {"export function debounce(fn, wait) {"}
            </span>
            <span className="line">{"  let timer;"}</span>
            <span className="line">{"  return (...args) => {"}</span>
            <span className="line">{"    clearTimeout(timer);"}</span>
            <span className="line">
              {"    timer = setTimeout(() => fn(...args), wait);"}
            </span>
            <span className="line">{"  };"}</span>
            <span className="line">{"}"}</span>
          </code>
        </pre>
      </CodeBlock>
    </div>
  );
}

export function CodeBlockBareDemo() {
  return (
    <div className={frame}>
      <CodeBlock className="my-0 w-full max-w-xl">
        <pre>
          <code className="text-foreground/80 block text-[12.5px]">
            <span className="line">{"npx assistant-ui init"}</span>
          </code>
        </pre>
      </CodeBlock>
    </div>
  );
}
