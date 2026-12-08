"use client";

import { useEffect, useState } from "react";
import {
  ElicitationForm,
  type ElicitationField,
  type ElicitationState,
} from "@/components/assistant-ui/elements/elicitation-form";

const noop = () => {};

const FIELDS: readonly ElicitationField[] = [
  {
    name: "repo",
    label: "Repository",
    value: "assistant-ui/assistant-ui",
    kind: "text",
    required: true,
  },
  {
    name: "visibility",
    label: "Visibility",
    value: "Private",
    kind: "choice",
    options: ["Public", "Private"],
  },
  { name: "notify", label: "Notify watchers", value: "true", kind: "toggle" },
];

const base = {
  server: "github-mcp",
  message:
    "Confirm where the release notes should be published before the tool runs.",
  fields: FIELDS,
  onFieldChange: noop,
  onAccept: noop,
  onDecline: noop,
};

const INITIAL_FIELDS: readonly ElicitationField[] = [
  {
    name: "visibility",
    label: "Visibility",
    value: "Private",
    kind: "choice",
    options: ["Public", "Private"],
  },
  { name: "notify", label: "Notify watchers", value: "true", kind: "toggle" },
];

export function ElicitationFormLive() {
  const [state, setState] = useState<ElicitationState>("request");
  const [fields, setFields] = useState(INITIAL_FIELDS);

  useEffect(() => {
    if (state === "request") return;
    const id = setTimeout(() => setState("request"), 2400);
    return () => clearTimeout(id);
  }, [state]);

  return (
    <ElicitationForm
      server="github-mcp"
      message="Choose how the release notes are published."
      fields={fields}
      state={state}
      onFieldChange={(name, value) =>
        setFields((current) =>
          current.map((item) =>
            item.name === name ? { ...item, value } : item,
          ),
        )
      }
      onAccept={() => setState("accepted")}
      onDecline={() => setState("declined")}
    />
  );
}

export function ElicitationFormSent() {
  return <ElicitationForm {...base} state="accepted" />;
}

export function ElicitationFormDeclined() {
  return <ElicitationForm {...base} state="declined" />;
}

export function ElicitationFormMissingField() {
  return (
    <ElicitationForm
      {...base}
      state="request"
      fields={FIELDS.map((item) =>
        item.name === "repo" ? { ...item, value: "" } : item,
      )}
    />
  );
}

export function ElicitationFormLongRequest() {
  return (
    <ElicitationForm
      {...base}
      onFieldChange={undefined}
      state="request"
      server="atlassian-confluence-enterprise-mcp.internal.acme.dev"
      message="The page you asked for lives in a space you have not used before. Pick the space, the parent page, and who should be able to see it. Nothing is published until you send this."
      fields={[
        {
          name: "parent",
          label: "Parent page",
          value: "Engineering / Platform / Runbooks / Incident response / 2026",
          kind: "text",
          required: true,
        },
        {
          name: "space",
          label: "Space",
          value: "PLAT",
          kind: "choice",
          options: ["ENG", "PLAT", "SEC", "DOCS", "SUPPORT", "SALES", "HR"],
        },
        {
          name: "restrict",
          label: "Restrict to my team",
          value: "false",
          kind: "toggle",
        },
      ]}
    />
  );
}
