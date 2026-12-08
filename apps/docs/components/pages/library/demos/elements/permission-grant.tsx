"use client";

import { useEffect, useState } from "react";
import {
  PermissionGrant,
  type GrantScope,
} from "@/components/assistant-ui/elements/permission-grant";

const noop = () => {};

const base = {
  capability: "Filesystem access",
  requester: "filesystem-mcp",
  reach: [
    "Read and write files under the workspace",
    "Run commands you have already approved",
    "No network access",
  ],
};

export function PermissionGrantLive() {
  const [scope, setScope] = useState<GrantScope | "pending">("pending");

  useEffect(() => {
    if (scope === "pending") return;
    const id = setTimeout(() => setScope("pending"), 2600);
    return () => clearTimeout(id);
  }, [scope]);

  return <PermissionGrant {...base} scope={scope} onGrant={setScope} />;
}

export function PermissionGrantSession() {
  return <PermissionGrant {...base} scope="session" onGrant={noop} />;
}

export function PermissionGrantAlways() {
  return <PermissionGrant {...base} scope="always" onGrant={noop} />;
}

export function PermissionGrantDenied() {
  return <PermissionGrant {...base} scope="denied" onGrant={noop} />;
}

export function PermissionGrantReadOnly() {
  return <PermissionGrant {...base} scope="pending" />;
}

export function PermissionGrantWideReach() {
  return (
    <PermissionGrant
      capability="Google Workspace read and write access for the whole organization"
      requester="google-workspace-mcp.internal.acme.dev"
      reach={[
        "Read every email in your inbox, including archived threads",
        "Send email in your name",
        "Create, edit, and delete calendar events",
        "Read and edit any Drive file shared with you",
        "List members of every group you belong to",
        "Keeps working after you close this tab",
      ]}
      scope="pending"
      onGrant={noop}
    />
  );
}
