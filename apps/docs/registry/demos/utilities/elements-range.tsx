"use client";

import { useId, useState } from "react";
import {
  announced,
  at,
  clamp,
  indexIn,
  pct,
  progressOf,
  take,
} from "@/components/assistant-ui/utils/range";
import {
  field,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const STEPS = [
  "Install dependencies",
  "Build packages",
  "Run unit tests",
  "Bundle the docs",
  "Upload artifacts",
  "Promote to production",
];

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-muted-foreground text-xs">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          field,
          mono,
          "focus-visible:ring-foreground/20 w-full rounded-lg px-2.5 py-1.5 text-[12px] outline-none focus-visible:ring-1",
        )}
      />
    </div>
  );
}

function Out({ call, value }: { call: string; value: string }) {
  return (
    <>
      <dt className={cn(mono, "text-muted-foreground truncate")}>{call}</dt>
      <dd className={cn(mono, "truncate text-end")}>{value}</dd>
    </>
  );
}

export function ElementsRangeDemo() {
  const [shownText, setShownText] = useState("9");
  const [currentText, setCurrentText] = useState("3");
  const [usedText, setUsedText] = useState("7.3");

  const shown = Number.parseFloat(shownText);
  const current = Number.parseFloat(currentText);
  const used = Number.parseFloat(usedText);

  const visible = take(STEPS, shown);
  const currentIndex = indexIn(visible, current);
  const currentStep = at(visible, current);
  const done = progressOf(current, visible.length);
  const share = pct(used, 21);
  const rawShare = (used / 21) * 100;

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        <NumberField
          label="Steps shown"
          value={shownText}
          onChange={setShownText}
        />
        <NumberField
          label="Current step"
          value={currentText}
          onChange={setCurrentText}
        />
        <NumberField
          label="GB of 21 used"
          value={usedText}
          onChange={setUsedText}
        />
      </div>

      <div className={cn(paper, "flex flex-col gap-3 rounded-[20px] p-4")}>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[13.5px] font-medium">Deploy</span>
          <span className="text-muted-foreground text-xs tabular-nums">
            {done} of {visible.length} done
          </span>
        </div>
        {visible.length === 0 ? (
          <p className="text-muted-foreground text-[13px]">No steps to show.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {visible.map((step, index) => (
              <li
                key={step}
                aria-current={index === currentIndex ? "step" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-2 py-1 text-[13px]",
                  index === currentIndex
                    ? "bg-foreground/[0.06] font-medium"
                    : index < done
                      ? "text-muted-foreground line-through"
                      : "text-muted-foreground",
                )}
              >
                <span className="w-4 text-xs tabular-nums">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="text-muted-foreground text-xs">
            Artifact storage
          </span>
          <div
            role="meter"
            aria-label="Artifact storage"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={announced(share)}
            className="bg-foreground/[0.08] h-1.5 overflow-hidden rounded-full"
          >
            <div
              className="bg-foreground h-full rounded-full"
              style={{ width: `${share}%` }}
            />
          </div>
        </div>
      </div>

      <dl
        className={cn(
          field,
          "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 rounded-xl p-3",
        )}
      >
        <Out
          call={`take(steps, ${shownText || "NaN"})`}
          value={`${visible.length} items`}
        />
        <Out
          call={`indexIn(shown, ${currentText || "NaN"})`}
          value={String(currentIndex)}
        />
        <Out
          call={`at(shown, ${currentText || "NaN"})`}
          value={currentStep ? `"${currentStep}"` : "undefined"}
        />
        <Out
          call={`progressOf(${currentText || "NaN"}, ${visible.length})`}
          value={String(done)}
        />
        <Out
          call={`clamp(${currentText || "NaN"}, 0, 5)`}
          value={String(clamp(current, 0, 5))}
        />
        <Out call={`pct(${usedText || "NaN"}, 21)`} value={String(share)} />
        <Out
          call={`announced(pct(${usedText || "NaN"}, 21))`}
          value={String(announced(share))}
        />
        <Out
          call={`${usedText || "NaN"} / 21 * 100`}
          value={Number.isFinite(rawShare) ? `${rawShare}%` : String(rawShare)}
        />
      </dl>
    </div>
  );
}
