// app/middleware.ts redirects the bare domain to www, except under /apps/,
// which serves documents that must answer on the bare domain itself
// (did:web:assistant-ui.com:apps:* identities). Other sites read them.
export const APPS_DOCUMENT_HEADERS = {
  source: "/apps/:path*",
  headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
};
