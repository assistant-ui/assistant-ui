"use client";

import {
  BadgeDollarSignIcon,
  CreditCardIcon,
  FileSearchIcon,
  HeadsetIcon,
  ScrollTextIcon,
} from "lucide-react";
import {
  ApprovalCard,
  type ApprovalState,
} from "@/components/assistant-ui/elements/approval-card";
import {
  ToolTimeline,
  type TimelineStep,
} from "@/components/assistant-ui/elements/tool-timeline";
import { cn } from "@/lib/utils";
import { card, useSceneClock } from "./stage";

const REFUND_STEPS: TimelineStep[] = [
  { verb: "Looked up", chip: "order #48213", icon: FileSearchIcon },
  { verb: "Checked", chip: "30-day policy", icon: ScrollTextIcon },
  { verb: "Refunded", chip: "$1,295.00", icon: CreditCardIcon },
];

/** A Tool Timeline of the support agent's run in back; an Approval Card in front waits for a person to approve the refund. */
export function ApprovalScene() {
  const askAt = 1900;
  const approveAt = 3900;
  const doneAt = approveAt + 1700;
  const t = useSceneClock(doneAt + 300);
  const state: ApprovalState =
    t < approveAt ? "request" : t < doneAt ? "running" : "done";
  const pressing = t >= approveAt - 250 && t < approveAt;
  const streaming = t < askAt || (t >= approveAt && t < doneAt);
  const visibleSteps = t < 500 ? 0 : t < 1200 ? 1 : t < approveAt + 500 ? 2 : 3;
  const restingLabel =
    t < approveAt ? "Waiting for approval" : "Refunded order #48213";
  const activeLabel =
    t < approveAt ? "Checking order #48213" : "Sending the refund";

  return (
    <>
      <div
        className={cn(
          card,
          "absolute top-4 right-14 left-4 flex h-[15rem] flex-col overflow-hidden rounded-(--radius-thread)",
        )}
      >
        <div className="border-foreground/10 flex items-center gap-2 border-b px-4 py-2 text-[12px]">
          <HeadsetIcon className="text-muted-foreground size-3.5" />
          <span className="font-medium">Support agent</span>
          <span className="text-muted-foreground ms-auto truncate">
            Ticket #4821
          </span>
        </div>
        <div inert className="px-4 pt-3">
          <ToolTimeline
            className="max-w-none"
            steps={REFUND_STEPS}
            visibleSteps={visibleSteps}
            streaming={streaming}
            open
            onOpenChange={() => undefined}
            restingLabel={restingLabel}
            activeLabel={activeLabel}
            stats={[]}
          />
        </div>
      </div>
      {t >= askAt ? (
        <div
          inert={state === "request"}
          className="fade-in slide-in-from-bottom-2 animate-in absolute right-4 bottom-4 w-[calc(100%-2rem)] max-w-[18rem] duration-300"
        >
          <ApprovalCard
            className={cn(
              card,
              "max-w-none",
              pressing &&
                "[&_[data-slot=approval-card-allow-once]]:scale-[0.96] [&_[data-slot=approval-card-allow-once]]:opacity-80",
            )}
            state={state}
            icon={<BadgeDollarSignIcon className="size-4" />}
            title="Refund $1,295.00"
            subtitle="Order #48213 · Maya Okafor"
            details={[
              { label: "Reason", value: "Cracked on arrival" },
              { label: "Refund to", value: "Visa ending 4242" },
            ]}
            allowOnceLabel="Approve refund"
            denyLabel="Deny"
            statusLabel={state === "done" ? "Refund sent" : "Sending refund"}
            onAllowOnce={() => undefined}
            onDeny={() => undefined}
          />
        </div>
      ) : null}
    </>
  );
}
