# Marketplace

Skills, plugins and connectors to add so the assistant can do more, with search. Added connectors show their status, tools and sign-in on the MCP server panel element; anything added has a menu to remove it.

- `components/marketplace/marketplace.tsx`: `MarketplacePage()`, no props. It draws its own title and search, so it needs no page header.
- `lib/marketplace.ts`: the listings and what was added, kept in this browser (`localStorage`). Skills come from the docs registry's skills folder (`registry/skills/_registry.ts`), each run as a / command; `useAdded`, `addListing`, `removeListing`, `authorizeConnector` and `loadMarketplace` are its API.
- `app/marketplace/page.tsx`: the page on its own.

The menu styles come from full chat's chat list (`components/chat/chat-list.tsx`), installed with this block. The skills import (`../../../skills/_registry`) only resolves inside the assistant-ui docs app; after `shadcn add`, replace it with your own list of skills.

Full chat shows it as its Marketplace page, loads what was added when it starts, and offers added skills as / commands in its message box.
