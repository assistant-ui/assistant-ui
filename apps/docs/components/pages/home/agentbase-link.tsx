import { ArrowRightIcon } from "lucide-react";
import { Link } from "@farm.js/core/client";

export function AgentbaseLink() {
  return (
    <Link
      href="/examples/agentbase"
      className="text-muted-foreground hover:text-foreground group inline-flex items-center gap-1 text-[13px] transition-colors"
    >
      See a full app built with assistant-ui
      <ArrowRightIcon
        aria-hidden
        className="size-3.5 transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}
