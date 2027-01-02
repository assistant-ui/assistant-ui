import { BuiltAltoExample } from "@/components/pages/examples/built-alto-example";

type AltoDemoProps = {
  /** A folder under examples/ that `DOCS_PAGE_DEMOS` in lib/examples.ts lists. */
  name: string;
  title: string;
  /** What the demo shows, in one line: agents read it in place of the demo. */
  description: string;
};

/** A live app in a docs page, run by Alto. */
export function AltoDemo({ name, title }: AltoDemoProps) {
  return (
    <div className="not-prose border-foreground/10 rounded-document my-6 h-[min(38rem,85svh)] overflow-hidden border">
      <BuiltAltoExample name={name} title={title} />
    </div>
  );
}

export function AltoDemoLLM({ description }: AltoDemoProps) {
  return <p>{description}</p>;
}
