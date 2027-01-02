import { AltoExample } from "@/components/pages/examples/lazy-alto-example";
import { getAltoExampleSrc } from "@/lib/alto-examples";

/** An example the docs build packed as an Alto app, by its folder under examples/. */
export function BuiltAltoExample({
  name,
  title,
}: {
  name: string;
  title: string;
}) {
  const src = getAltoExampleSrc(name);
  if (!src)
    return (
      <p className="text-muted-foreground p-6 text-sm">
        The example isn&apos;t built. Run <code>pnpm build:alto-examples</code>{" "}
        in apps/docs.
      </p>
    );
  return <AltoExample src={src} title={title} />;
}
