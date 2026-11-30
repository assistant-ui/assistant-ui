"use client";

import { Menu } from "@base-ui/react/menu";
import { EllipsisIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  McpServerPanel,
  type McpServer,
} from "@/components/assistant-ui/elements/mcp-server-panel";
import { field, paper } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import {
  addListing,
  authorizeConnector,
  CONNECTORS,
  PLUGINS,
  removeListing,
  SKILLS,
  useAdded,
  type AddedStatus,
  type Connector,
  type Listing,
} from "../../lib/marketplace";
import { cn } from "@/lib/utils";
import { itemClass, popupClass } from "./chat-list";

const SHELVES = [
  { title: "Skills", listings: SKILLS },
  { title: "Plugins", listings: PLUGINS },
  { title: "Connectors", listings: CONNECTORS },
] as const;

const statusOf = (listing: Listing, status: AddedStatus) =>
  listing.kind === "skill"
    ? `/${listing.command}`
    : status === "connected"
      ? "Connected"
      : status === "connecting"
        ? "Connecting"
        : status === "needs-auth"
          ? "Needs sign-in"
          : "Added";

/** Skills, plugins and connectors to add, so the assistant can do more. */
export function MarketplacePage() {
  const added = useAdded();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = (listing: Listing) =>
    !needle ||
    listing.name.toLowerCase().includes(needle) ||
    listing.description.toLowerCase().includes(needle);
  const shelves = SHELVES.map((shelf) => ({
    title: shelf.title,
    listings: (shelf.listings as readonly Listing[]).filter(matches),
  }));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-[22px] leading-tight font-medium tracking-normal">
            Marketplace
          </h1>
          <p className="text-muted-foreground text-[13.5px]">
            Add skills, plugins and connectors so the assistant can do more.
          </p>
        </div>
        <label
          className={cn(
            field,
            "flex h-9 w-full items-center gap-2 rounded-full px-3.5 sm:w-60",
          )}
        >
          <SearchIcon className="text-muted-foreground size-3.5 shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search the Marketplace"
            aria-label="Search the Marketplace"
            className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none"
          />
        </label>
      </div>

      {shelves.every((shelf) => shelf.listings.length === 0) && (
        <p className="text-muted-foreground text-[13px]">Nothing matches.</p>
      )}
      {shelves.map(
        (shelf) =>
          shelf.listings.length > 0 && (
            <section
              key={shelf.title}
              className="flex flex-col gap-3"
              aria-label={shelf.title}
            >
              <h2 className="text-[15px] font-medium tracking-normal">
                {shelf.title}
              </h2>
              <Servers connectors={shelf.listings.filter(isConnector)} />
              <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
                {shelf.listings.map((listing) => {
                  const status = added[listing.id]?.status;
                  return (
                    <Row
                      key={listing.id}
                      listing={listing}
                      {...(status ? { status: statusOf(listing, status) } : {})}
                    >
                      {status ? (
                        <ListingMenu listing={listing} />
                      ) : (
                        <TooltipIconButton
                          tooltip="Add"
                          aria-label={`Add ${listing.name}`}
                          onClick={() => addListing(listing)}
                        >
                          <PlusIcon />
                        </TooltipIconButton>
                      )}
                    </Row>
                  );
                })}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}

const isConnector = (listing: Listing): listing is Connector =>
  listing.kind === "connector";

const serverStatus = (status: AddedStatus | undefined) =>
  status === "connected" || status === "connecting" ? status : "needs-auth";

/** The connectors added, each with its status, its tools and a sign-in when it needs one. */
function Servers({ connectors }: { connectors: readonly Connector[] }) {
  const added = useAdded();
  const [expanded, setExpanded] = useState<string>();
  const servers: McpServer[] = connectors
    .filter((entry) => entry.id in added)
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      transport: entry.transport,
      status: serverStatus(added[entry.id]?.status),
      tools: entry.tools,
    }));
  if (servers.length === 0) return null;
  return (
    <McpServerPanel
      className="max-w-none"
      servers={servers}
      {...(expanded !== undefined ? { expandedId: expanded } : {})}
      onToggle={(id) => setExpanded((open) => (open === id ? undefined : id))}
      onAuthorize={authorizeConnector}
    />
  );
}

/** A listing as a row: its initial as an icon tile, its name and what it does, and one action. */
function Row({
  listing,
  status,
  children,
}: {
  listing: Listing;
  status?: string;
  children: ReactNode;
}) {
  return (
    <li className="flex min-w-0 items-center gap-3 py-2">
      <span
        aria-hidden
        className={cn(
          paper,
          "text-foreground/70 flex size-10 shrink-0 items-center justify-center rounded-xl text-[15px] font-medium",
        )}
      >
        {listing.name.charAt(0)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-[14px] font-medium">
            {listing.name}
          </span>
          {status && (
            <span className="text-muted-foreground shrink-0 text-xs">
              {status}
            </span>
          )}
        </span>
        <span className="text-muted-foreground truncate text-[13px]">
          {listing.description}
        </span>
      </span>
      {children}
    </li>
  );
}

/** What can be done to a listing already added. */
function ListingMenu({ listing }: { listing: Listing }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <TooltipIconButton
            tooltip="More"
            aria-label={`Options for ${listing.name}`}
          />
        }
      >
        <EllipsisIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={4}
          className="z-50 outline-none"
        >
          <Menu.Popup className={cn(popupClass, "w-48")}>
            <Menu.Item
              className={itemClass}
              onClick={() => removeListing(listing.id)}
            >
              <Trash2Icon className="text-muted-foreground size-3.5 shrink-0" />
              Remove
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
