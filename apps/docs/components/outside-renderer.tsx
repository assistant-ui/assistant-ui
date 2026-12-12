"use client";

import type { ReactNode } from "react";
import { usePathname } from "@farm.js/core/navigation";
import { isEmbeddedPath } from "@/lib/embedded-paths";

export function OutsideRenderer({ children }: { children: ReactNode }) {
  return isEmbeddedPath(usePathname()) ? null : children;
}
