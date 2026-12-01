import { Kbd, KbdGroup } from "@/registry/ui/base/kbd";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function KbdDemo() {
  return (
    <div className={frame}>
      <span className="text-muted-foreground flex items-center gap-2 text-[13px]">
        Search
        <KbdGroup>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </span>
      <span className="text-muted-foreground flex items-center gap-2 text-[13px]">
        Ask AI
        <KbdGroup>
          <Kbd>⌘</Kbd>
          <Kbd>I</Kbd>
        </KbdGroup>
      </span>
      <span className="text-muted-foreground flex items-center gap-2 text-[13px]">
        Send
        <Kbd>⏎</Kbd>
      </span>
    </div>
  );
}
