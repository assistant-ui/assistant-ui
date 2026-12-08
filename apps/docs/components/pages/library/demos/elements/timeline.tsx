"use client";

import {
  Timeline,
  type TimelineEvent,
} from "@/components/assistant-ui/elements/timeline";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const EVENTS: readonly TimelineEvent[] = [
  {
    id: "1",
    when: "past",
    time: "09:02",
    title: "Issue filed",
    detail: "Draft survives a thread switch",
  },
  { id: "2", when: "past", time: "09:40", title: "Reproduced" },
  {
    id: "3",
    when: "now",
    time: "10:15",
    title: "Fix in review",
    detail: "Clears the slot on switch",
  },
  { id: "4", when: "future", time: "11:00", title: "Release 0.14.1" },
];

const PHASES = [600, 600, 600, 0] as const;

export function TimelineLive() {
  const { phase } = useStoryPhases(PHASES);

  return (
    <Timeline
      events={EVENTS}
      visibleCount={Math.min(phase + 1, EVENTS.length)}
    />
  );
}

export function TimelineStreaming() {
  return <Timeline events={EVENTS} visibleCount={2} />;
}

export function TimelineAllPast() {
  return (
    <Timeline
      events={[
        { id: "1", when: "past", time: "09:02", title: "Issue filed" },
        { id: "2", when: "past", time: "09:40", title: "Reproduced" },
        { id: "3", when: "past", time: "10:15", title: "Fix merged" },
        {
          id: "4",
          when: "past",
          time: "11:00",
          title: "Release 0.14.1",
          detail: "Published to npm",
        },
      ]}
      visibleCount={4}
    />
  );
}

export function TimelineAllUpcoming() {
  return (
    <Timeline
      events={[
        { id: "1", when: "future", time: "Nov 10", title: "Code freeze" },
        {
          id: "2",
          when: "future",
          time: "Nov 12",
          title: "Release candidate",
        },
        { id: "3", when: "future", time: "Nov 17", title: "Launch" },
      ]}
      visibleCount={3}
    />
  );
}

export function TimelineSingleEvent() {
  return (
    <Timeline
      events={[
        {
          id: "1",
          when: "now",
          time: "14:30",
          title: "Deploy in progress",
          detail: "Rolling out to 3 of 12 regions",
        },
      ]}
      visibleCount={1}
    />
  );
}

export function TimelineLongDetail() {
  return (
    <Timeline
      events={[
        {
          id: "1",
          when: "past",
          time: "08:12",
          title: "Pager alert: elevated 5xx on api-gateway-us-east-1",
          detail:
            "Error rate rose from 0.2% to 6.8% after deploy 2026.11.03-1 rolled out to the primary region.",
        },
        {
          id: "2",
          when: "now",
          time: "08:31",
          title: "Rolling back to 2026.11.02-4",
          detail:
            "Traffic is draining from the new pods. Connection pool settings from the bad deploy are being reverted by hand on the two canaries that missed the rollback.",
        },
        {
          id: "3",
          when: "future",
          time: "09:30",
          title: "Postmortem draft due",
        },
      ]}
      visibleCount={3}
    />
  );
}
