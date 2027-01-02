"use client";

import { lazyComponent } from "@/lib/lazy-component";

export const AltoExample = lazyComponent(() =>
  import("./alto-example").then((module) => module.AltoExample),
);
