---
"@assistant-ui/tap": patch
---

The react shim's `createContext` works under React's react-server build, which has no `createContext`, such as in a Next.js route handler. It makes a context only tap reads there. The shim also loads there in Node, which refused it before over a named `useInsertionEffect` import.
