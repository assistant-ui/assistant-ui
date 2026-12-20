# with-kling

Connects `assistant-ui` (`@assistant-ui/react-mcp`) to the official **Kling AI Remote MCP** servers using Streamable HTTP and OAuth 2.1 (PKCE + Dynamic Client Registration), without a Kling API key; running the chat app still requires `OPENAI_API_KEY`.

Because browsers enforce CORS preflight checks on cross-origin MCP/OAuth requests, the example includes an allowlisted same-origin Next.js proxy (`/api/mcp/global` and `/api/mcp/cn`) for OAuth discovery, Dynamic Client Registration, token exchange, and Streamable HTTP traffic while keeping interactive user login on `https://kling.ai` or `https://klingai.com`.

## Endpoints & Tool Discovery

| Region | Local Same-Origin Proxy | Upstream Hosted Remote MCP Endpoint | Setup Guide |
| --- | --- | --- | --- |
| **Global** | `/api/mcp/global` | `https://kling.ai/mcp/plugin` | https://kling.ai/app/mcp/guide |
| **China Mainland (`国内站`)** | `/api/mcp/cn` | `https://klingai.com/mcp/plugin` | https://klingai.com/app/mcp/guide |

Once authorized, available Kling tools are discovered automatically from the connected MCP server via `@assistant-ui/react-mcp` and forwarded to `@assistant-ui/ai-sdk`. Refer to the official [Global MCP Guide](https://kling.ai/app/mcp/guide) or [China Mainland MCP Guide](https://klingai.com/app/mcp/guide) for current model capabilities and tool schemas.

## Run

Copy `examples/with-kling/app/.env.example` to `examples/with-kling/app/.env.local` and set `OPENAI_API_KEY`, then start the Next.js app:

```sh
cd examples/with-kling
cp app/.env.example app/.env.local
pnpm dev
```

Open `http://localhost:3010`, open the MCP connector dialog, click **Connect** on **Kling AI (Global)** or **Kling AI (China Mainland / 国内站)**, and complete **Authorize ↗**. When authorization completes in `/mcp/callback`, both the callback tab and the originating chat tab reconnect automatically with Kling tools active.
