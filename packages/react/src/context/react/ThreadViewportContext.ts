"use client";

import { createContext } from "react";
import type { ReadonlyStore } from "../ReadonlyStore";
import type { UseBoundStore } from "zustand";
import { createContextHook } from "./utils/createContextHook";
import { createContextStoreHook } from "./utils/createContextStoreHook";
import type { ThreadViewportState } from "../stores/ThreadViewport";

export type ThreadViewportContextValue = {
  useThreadViewport: UseBoundStore<ReadonlyStore<ThreadViewportState>>;
};

export const ThreadViewportContext =
  createContext<ThreadViewportContextValue | null>(null);

const useThreadViewportContext = createContextHook(
  ThreadViewportContext,
  "ThreadPrimitive.Viewport",
);

const storeHooks = createContextStoreHook(
  useThreadViewportContext,
  "useThreadViewport",
);

// A destructured export is published as a binding pattern, not named constants.
export const useThreadViewport = storeHooks.useThreadViewport,
  useThreadViewportStore = storeHooks.useThreadViewportStore;
