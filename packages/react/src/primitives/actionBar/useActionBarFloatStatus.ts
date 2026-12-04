"use client";

import { actionBarFloatStatus } from "@assistant-ui/core/store/internal";
import { useAuiState } from "@assistant-ui/store";

export { HideAndFloatStatus } from "@assistant-ui/core/store/internal";
export type UseActionBarFloatStatusProps = Parameters<
  typeof actionBarFloatStatus
>[1];

export const useActionBarFloatStatus = (
  options: UseActionBarFloatStatusProps,
) => useAuiState((s) => actionBarFloatStatus(s, options));
