import type { ReactNode } from "react";
import { LibraryHeader } from "@/components/pages/library/library-header";
import { DiscordIcon } from "@/components/icons/discord";
import { GitHubIcon } from "@/components/icons/github";
import { LegalLinks } from "@/components/shared/legal-links";
import { StatusBadge } from "@/components/shared/status-badge";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { getSetupSteps, LIBRARY_SECTIONS } from "@/lib/registry";

export default async function LibraryLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <LibraryHeader
        sections={LIBRARY_SECTIONS}
        setup={await getSetupSteps()}
      />
      <div className="flex-1">{children}</div>
      <footer className="py-6">
        <div className="text-muted-foreground mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <LegalLinks />
          <div className="flex flex-wrap items-center gap-4">
            <StatusBadge />
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href="https://x.com/assistantui"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground flex size-7 items-center justify-center transition-colors"
                aria-label="X (Twitter)"
              >
                <svg
                  aria-hidden="true"
                  className="size-4"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
              <a
                href="https://github.com/assistant-ui/assistant-ui"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground flex size-7 items-center justify-center transition-colors"
                aria-label="GitHub"
              >
                <GitHubIcon className="size-4" />
              </a>
              <a
                href="https://discord.gg/S9dwgCNEFs"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground flex size-7 items-center justify-center transition-colors"
                aria-label="Discord"
              >
                <DiscordIcon className="size-4" />
              </a>
              <ThemeToggle className="hover:text-foreground" />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
