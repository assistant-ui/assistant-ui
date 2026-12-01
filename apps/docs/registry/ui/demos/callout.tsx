import { Callout } from "@/registry/ui/base/callout";
import { Kbd } from "@/registry/ui/base/kbd";

const frame = "flex flex-col justify-center gap-1 p-10";

export function CalloutDemo() {
  return (
    <div className={frame}>
      <Callout type="info">
        Streaming starts after the first token arrives.
      </Callout>
      <Callout type="warning">
        This adapter needs an API key at build time.
      </Callout>
      <Callout type="success">The thread was exported as markdown.</Callout>
    </div>
  );
}

export function CalloutTitledDemo() {
  return (
    <div className={frame}>
      <Callout type="idea" title="Tip">
        Press <Kbd>⌘</Kbd> <Kbd>I</Kbd> anywhere on the site to ask the docs.
      </Callout>
      <Callout type="error" title="Build failed">
        The registry item names a file that does not exist.
      </Callout>
    </div>
  );
}
