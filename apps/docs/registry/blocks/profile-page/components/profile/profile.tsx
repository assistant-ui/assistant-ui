"use client";

import { UserIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { HeatGraph } from "@/components/assistant-ui/elements/heat-graph";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { dayOf, sentPerDay } from "@/registry/blocks/full-chat/lib/saved-chats";
import sampleActivity from "../../lib/sample-activity.json";
import { PageHeader } from "@/registry/blocks/full-chat/components/chat/page-header";

type Activity = { points: { date: string; count: number }[]; total: number };

/** The sample year, ending yesterday so it stays recent, plus what this browser sent, as of `now`. */
function activityOf(now: Date, sent: Record<string, number>): Activity {
  const yearAgo = dayOf(
    new Date(now.getFullYear() - 1, now.getMonth(), now.getDate() + 1),
  );
  const byDay: Record<string, number> = {};
  sampleActivity.forEach((count, index, all) => {
    const day = dayOf(
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - (all.length - index),
      ),
    );
    byDay[day] = count;
  });
  for (const [day, count] of Object.entries(sent))
    byDay[day] = (byDay[day] ?? 0) + count;
  const points = Object.entries(byDay).map(([date, count]) => ({
    date,
    count,
  }));
  const total = points.reduce(
    (sum, point) => (point.date >= yearAgo ? sum + point.count : sum),
    0,
  );
  return { points, total };
}

/** Who is using the chat, and how much they chatted each day: the chats saved in this browser on top of a made-up year. */
export function Profile() {
  const [activity, setActivity] = useState<Activity | null>(null);

  useEffect(() => {
    let current = true;
    const show = (sent: Record<string, number>) => {
      if (current) setActivity(activityOf(new Date(), sent));
    };
    sentPerDay()
      .then(show)
      .catch((error: unknown) => {
        console.error(error);
        show({});
      });
    return () => {
      current = false;
    };
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Profile"
        description="Who is chatting, and how much they chatted each day this year."
      />
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className="bg-foreground/[0.06] text-muted-foreground flex size-14 shrink-0 items-center justify-center rounded-full"
        >
          <UserIcon className="size-6" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="truncate text-[15px] font-medium tracking-normal">
            Guest
          </h2>
          <p className="text-muted-foreground truncate text-[13px]">
            Not signed in
          </p>
        </div>
      </div>

      <section
        aria-labelledby="profile-activity"
        className={cn(paper, "flex flex-col gap-4 rounded-[20px] p-4")}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3
            id="profile-activity"
            className="text-[13.5px] font-medium tracking-normal"
          >
            Activity
          </h3>
          {activity && (
            <p className="text-muted-foreground text-[13px]">
              {activity.total === 1
                ? "1 message"
                : `${activity.total} messages`}{" "}
              in the last year
            </p>
          )}
        </div>
        <HeatGraph data={activity?.points ?? []} />
      </section>
    </div>
  );
}
