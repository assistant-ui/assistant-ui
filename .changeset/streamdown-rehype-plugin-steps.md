---
"@assistant-ui/react-streamdown": patch
---

`rehype-harden` and `rehype-sanitize` passed in `rehypePlugins` run as separate steps after the built-in ones. Their options used to be merged into the built-in steps, which left the allow-all default in place for an empty or omitted allow-list and applied one instance's sanitize schema to all the others. A step added this way can only restrict what the built-in steps let through; `allowedTags` is the way to allow more tags.
