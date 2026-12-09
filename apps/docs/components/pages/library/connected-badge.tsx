/** Marks a component that reads the assistant-ui runtime itself, where the others take props. */
export function ConnectedBadge() {
  return (
    <span className="bg-muted text-muted-foreground shrink-0 rounded-sm px-1.5 py-0.5 text-xs whitespace-nowrap">
      AUI connected
    </span>
  );
}
