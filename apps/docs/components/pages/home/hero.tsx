"use client";

import { Fragment, type CSSProperties } from "react";
import { analytics } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { SetupCommandPrompt } from "@/components/shared/setup-command-prompt";
import { HeroDemos } from "@/components/pages/home/hero-demos";
import { GitHubStars } from "@/components/pages/home/github-stars";
import { NpmDownloads } from "@/components/pages/home/npm-downloads";
import { typeDeck, typeHero } from "@/components/shared/type";
import { AGENT_SETUP_PROMPT } from "@/lib/agent-setup-prompt";
import { CONTACT_SALES_PATH } from "@/lib/contact-sales";
import { cn } from "@/lib/utils";
import { ArrowRightIcon } from "lucide-react";
import Image from "@farm.js/core/image";
import { Link } from "@farm.js/core/client";

const HEADLINE_WORDS = ["The", "frontend", "library", "for", "AI", "agents."];

export function Hero({
  stars,
  downloads,
}: {
  stars: number | null;
  downloads: number | null;
}) {
  return (
    <section className="relative flex flex-col pb-4 md:pb-8">
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-14">
        <div className="relative flex flex-col gap-4">
          <div className="flex flex-col gap-3 pb-1">
            <h1 className={cn(typeHero, "max-w-[20ch]")}>
              {HEADLINE_WORDS.map((word, index) => (
                <Fragment key={index}>
                  <span
                    className="hero-word"
                    style={{ animationDelay: `${index * 90}ms` }}
                  >
                    <span
                      className="hero-word-ink"
                      style={{ animationDelay: `${index * 90}ms` }}
                    >
                      {word}
                    </span>
                  </span>{" "}
                </Fragment>
              ))}
              <span
                aria-hidden
                className="hero-caret ml-1 inline-block h-[0.72em] w-[3px] bg-blue-500 align-baseline"
              />
            </h1>
            <p
              className={cn(typeDeck, "hero-rise")}
              style={{ animationDelay: "550ms" }}
            >
              Primitives and a runtime for production chat. Any backend, through
              adapters.
            </p>
          </div>

          <HeroCta
            section="hero"
            className="hero-rise"
            style={{ animationDelay: "700ms" }}
          />

          <div
            className="hero-rise text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-3 text-[13px]"
            style={{ animationDelay: "850ms" }}
          >
            <a
              href="https://github.com/assistant-ui/assistant-ui"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              <GitHubStars stars={stars} />
            </a>
            <span className="bg-muted-foreground/20 rounded-capsule hidden size-1 sm:block" />
            <a
              href="https://www.npmjs.com/package/@assistant-ui/react"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              <NpmDownloads downloads={downloads} />
            </a>
            <span className="bg-muted-foreground/20 rounded-capsule hidden size-1 sm:block" />
            <span className="inline-flex w-full items-center gap-1.5 sm:w-auto">
              Backed by
              <Image
                src="/icons/yc_logo.png"
                alt="Y Combinator"
                height={18}
                width={18}
                className="rounded-full"
              />
              Combinator
            </span>
          </div>
        </div>

        <HeroDemos className="hero-rise" style={{ animationDelay: "400ms" }} />
      </div>
    </section>
  );
}

/** The hero's call to action: the setup prompt plus a link to sales. */
export function HeroCta({
  section,
  className,
  style,
}: {
  section: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-3", className)}
      style={style}
    >
      <SetupCommandPrompt
        page="home"
        section={section}
        prompt={AGENT_SETUP_PROMPT}
      />
      <Button
        variant="ghost"
        nativeButton={false}
        className="group/expert hover:bg-transparent aria-expanded:bg-transparent dark:hover:bg-transparent"
        render={
          <Link
            prefetch="intent"
            href={CONTACT_SALES_PATH}
            onClick={() => analytics.cta.clicked("contact_sales", section)}
          />
        }
      >
        Talk to an expert
        <ArrowRightIcon
          aria-hidden
          className="transition-transform duration-200 group-hover/expert:translate-x-1"
        />
      </Button>
    </div>
  );
}
