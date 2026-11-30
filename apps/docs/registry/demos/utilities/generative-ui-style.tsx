"use client";

import { useState, type CSSProperties } from "react";
import {
  field,
  fieldInteractive,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const THEME_VARS = ["--aui-success", "--aui-warning", "--aui-panel"] as const;

const COMPACT = {
  "--aui-control-height": "2rem",
  "--aui-control-font-size": "0.8125rem",
  "--aui-button-padding-x": "0.875rem",
} as CSSProperties;

function Toggle({
  label,
  pressed,
  onChange,
}: {
  label: string;
  pressed: boolean;
  onChange: (pressed: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onChange(!pressed)}
      className={cn(
        "focus-visible:ring-foreground/20 rounded-lg px-2.5 py-1 text-xs outline-none focus-visible:ring-1",
        pressed
          ? "bg-foreground text-background"
          : cn(fieldInteractive, "text-muted-foreground"),
      )}
    >
      {label}
    </button>
  );
}

export function GenerativeUiStyleDemo() {
  const [framed, setFramed] = useState(false);
  const [compact, setCompact] = useState(false);
  const [approved, setApproved] = useState(false);

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <Toggle label="Framed card" pressed={framed} onChange={setFramed} />
        <Toggle
          label="Compact controls"
          pressed={compact}
          onChange={setCompact}
        />
      </div>

      <div
        data-aui="root"
        style={compact ? COMPACT : undefined}
        className="my-0!"
      >
        <div data-aui="card" {...(framed ? { "data-aui-surface": "" } : {})}>
          <div
            data-aui="row"
            data-aui-justify="between"
            data-aui-align="center"
          >
            <h3 data-aui="card-title">Weekly revenue</h3>
            <span data-aui="badge" data-aui-variant="success">
              On track
            </span>
          </div>
          <div data-aui="row" data-aui-gap="5" className="flex-wrap">
            <div data-aui="fact">
              <p data-aui="fact-label">Revenue</p>
              <p data-aui="fact-value">
                $48,200
                <span data-aui="fact-delta" data-aui-tone="good">
                  +12%
                </span>
              </p>
            </div>
            <div data-aui="fact">
              <p data-aui="fact-label">Refunds</p>
              <p data-aui="fact-value">
                $1,240
                <span data-aui="fact-delta" data-aui-tone="bad">
                  +3%
                </span>
              </p>
            </div>
            <div data-aui="fact">
              <p data-aui="fact-label">Orders</p>
              <p data-aui="fact-value">
                612
                <span data-aui="fact-delta" data-aui-tone="neutral">
                  0%
                </span>
              </p>
            </div>
          </div>
          <div
            data-aui="alert"
            data-aui-tone={approved ? "success" : "warning"}
          >
            <p data-aui="alert-title">
              {approved ? "Payout approved" : "Payout needs approval"}
            </p>
            <p data-aui="alert-desc">
              {approved
                ? "Funds arrive in two business days."
                : "Payouts over $40,000 wait for a second reviewer."}
            </p>
          </div>
          <div data-aui="row" data-aui-justify="end">
            <button
              type="button"
              data-aui="button"
              data-aui-style="ghost"
              onClick={() => setApproved(false)}
            >
              Hold
            </button>
            <button
              type="button"
              data-aui="button"
              data-aui-style="primary"
              onClick={() => setApproved(true)}
            >
              Approve payout
            </button>
          </div>
          <p data-aui="caption">Updated Monday, 9:00</p>
        </div>
      </div>

      <ul
        aria-label="Theme variables"
        className={cn(field, "flex flex-col gap-2 rounded-xl p-3")}
      >
        {THEME_VARS.map((name) => (
          <li key={name} className="flex items-center gap-3">
            <span
              aria-hidden
              style={{ backgroundColor: `var(${name})` }}
              className="border-foreground/10 size-4 shrink-0 rounded-full border"
            />
            <span className={mono}>{name}</span>
          </li>
        ))}
        <li className="flex items-center gap-3">
          <span aria-hidden className="size-4 shrink-0" />
          <span className={cn(mono, "text-muted-foreground")}>
            {compact
              ? "--aui-control-height: 2rem"
              : "--aui-control-height: 2.5rem (default)"}
          </span>
        </li>
      </ul>
    </div>
  );
}
