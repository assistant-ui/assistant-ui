"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "@farm.js/core/navigation";

export function ScrollReset() {
  const pathname = usePathname();
  const shownPathname = useRef(pathname);
  const poppedPathname = useRef<string | null>(null);

  // `usePathname` renders the new path from a popstate listener it adds in an
  // effect. A layout effect adds this one first, so it runs before that render.
  useLayoutEffect(() => {
    const onPop = () => {
      poppedPathname.current = window.location.pathname;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useLayoutEffect(() => {
    if (shownPathname.current === pathname) return;
    shownPathname.current = pathname;
    const restored = poppedPathname.current === pathname;
    poppedPathname.current = null;
    if (!restored) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
