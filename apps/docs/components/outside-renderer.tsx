"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { isEmbeddedPath } from "@/lib/embedded-paths";

export function OutsideRenderer({ children }: { children: ReactNode }) {
  return isEmbeddedPath(usePathname()) ? null : children;
}
