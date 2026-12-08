/** A platform a component ships on, drawn as the item page's other badges are. */
export function PlatformBadge({ platform }: { platform: string }) {
  return (
    <span className="bg-muted text-muted-foreground shrink-0 rounded-sm px-1.5 py-0.5 text-xs whitespace-nowrap">
      {platform}
    </span>
  );
}
