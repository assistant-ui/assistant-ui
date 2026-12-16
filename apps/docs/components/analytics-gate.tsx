"use client";

import { usePathname } from "@farm.js/core/navigation";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import {
  followAnalyticsConsent,
  getStoredConsent,
  hasGlobalPrivacyControl,
} from "@/lib/consent";

const analyticsAllowed = () =>
  !hasGlobalPrivacyControl() && getStoredConsent() !== "denied";

// Custom events carry search queries and clicks, so they follow PostHog's rule
// rather than the cookieless page views' one: in a consent region they wait for
// an accept.
let customEventsAllowed = false;
if (typeof window !== "undefined") {
  followAnalyticsConsent((allowed) => {
    customEventsAllowed = allowed;
  });
}

export function AnalyticsGate() {
  const pathname = usePathname();
  return (
    <>
      <Analytics
        route={pathname}
        beforeSend={(event) =>
          analyticsAllowed() && (event.type !== "event" || customEventsAllowed)
            ? event
            : null
        }
      />
      <SpeedInsights
        route={pathname}
        beforeSend={(event) => (analyticsAllowed() ? event : null)}
      />
    </>
  );
}
