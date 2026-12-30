import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import {
  DIAGNOSTICS_ROOT,
  FARM_ROOT,
  PUBLIC_ROOT,
  SERVER_ROOT,
} from "./farm-output.mts";
import {
  firstLoadAssets,
  matchPageRoute,
  staticImports,
  type ViteManifest,
} from "./farm-page-assets.mts";
import {
  checkInOrder,
  productionServerCount,
} from "./production-check-pool.mts";
import {
  expectedPageStatus,
  MISSING_PAGE,
  missingSourceFallbacks,
  missingPprHeader,
  UNLISTED_PAGES,
  uncheckedPageRoutes,
} from "./production-routes.mts";
import {
  CODE_HIGHLIGHT_STORE,
  saveCodeHighlights,
} from "./code-highlight-store.mts";
import { LLMS_FULL_FILE } from "../lib/llms-full-file.ts";

const entry = path.join(SERVER_ROOT, "index.mjs");
const shippedMarkdown = path.join(SERVER_ROOT, LLMS_FULL_FILE);
const PAGE_TIMEOUT_MS = 30_000;
// One request renders every docs page, and a busy build machine takes several
// times longer than an idle one. Visitors get the file this check ships.
const FULL_MARKDOWN_TIMEOUT_MS = 180_000;

function startServer(index: number) {
  const child = spawn(
    process.execPath,
    process.env.VERCEL
      ? [fileURLToPath(new URL("./vercel-preview.mjs", import.meta.url)), entry]
      : [entry],
    {
      cwd: SERVER_ROOT,
      env: {
        ...process.env,
        PORT: "0",
        HOST: "127.0.0.1",
        NODE_ENV: "production",
        DOCS_CODE_SEED_DIR: CODE_HIGHLIGHT_STORE,
        ...(index === 0 ? { DOCS_CODE_VERIFY_HIGHLIGHT: "1" } : {}),
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const log = { output: "" };
  let stdout = "";
  child.stdout.on("data", (data) => {
    const chunk = String(data);
    stdout += chunk;
    log.output += chunk;
  });
  child.stderr.on("data", (data) => {
    log.output += data;
  });
  const closed = once(child, "close").catch(() => {});
  const origin = new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error(`Built server did not start.\n${log.output}`)),
      30_000,
    );
    const done = (error?: Error, value?: string) => {
      clearTimeout(timeout);
      child.stdout.off("data", ready);
      child.off("exit", exited);
      error ? reject(error) : resolve(value!);
    };
    const ready = () => {
      const match = stdout.match(
        /Listening on (http:\/\/127\.0\.0\.1:\d+)(?:\r?\n|\s)/,
      );
      if (match) done(undefined, match[1]);
    };
    const exited = () =>
      done(new Error(`Built server exited before readiness.\n${log.output}`));
    child.stdout.on("data", ready);
    child.once("exit", exited);
    child.once("error", done);
  });
  return { child, closed, log, origin };
}

await rm(shippedMarkdown, { force: true });
const servers = Array.from({ length: productionServerCount() }, (_, index) =>
  startServer(index),
);
const stopServers = () => {
  for (const { child } of servers) {
    if (child.exitCode === null && !child.killed) child.kill("SIGTERM");
  }
};
const onSignal = (signal: NodeJS.Signals) => {
  stopServers();
  process.exit(signal === "SIGINT" ? 130 : 143);
};
process.once("SIGINT", onSignal);
process.once("SIGTERM", onSignal);
try {
  await mkdir(DIAGNOSTICS_ROOT, { recursive: true });
  await rm(path.join(DIAGNOSTICS_ROOT, "production-pages.json"), {
    force: true,
  });
  await rm(path.join(DIAGNOSTICS_ROOT, "llms-full.txt"), { force: true });
  const started = await Promise.allSettled(servers.map(({ origin }) => origin));
  const notStarted = started.find(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );
  if (notStarted) throw notStarted.reason;
  const origins = started.map(
    (result) => (result as PromiseFulfilledResult<string>).value,
  );
  const get = async (
    origin: string,
    route: string,
    expectedStatus = 200,
    timeout = PAGE_TIMEOUT_MS,
  ) => {
    const response = await fetch(origin + route, {
      headers: { "user-agent": "assistant-ui-build-check" },
      redirect: "manual",
      signal: AbortSignal.timeout(timeout),
    });
    if (response.status !== expectedStatus)
      throw new Error(
        `${route} answered ${response.status}, expected ${expectedStatus}.\n${(await response.text()).slice(0, 250)}`,
      );
    return response;
  };
  const getFullMarkdown = async (origin: string) =>
    (await get(origin, "/llms-full.txt", 200, FULL_MARKDOWN_TIMEOUT_MS)).text();
  const sitemap = await (await get(origins[0]!, "/sitemap.xml")).text();
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url!.replaceAll("&amp;", "&")).pathname,
  );
  if (urls.length === 0)
    throw new Error("The built sitemap contains no pages.");
  const sitemapPages = new Set(urls);
  const runtime = JSON.parse(
    await readFile(path.join(FARM_ROOT, "route-runtime-manifest.json"), "utf8"),
  ) as { routes: { kind: string; pattern: string }[] };
  const patterns = runtime.routes
    .filter(({ kind }) => kind === "page")
    .map(({ pattern }) => pattern);
  const routes = [
    ...new Set([
      ...urls,
      ...patterns.filter((route) => !route.includes("[")),
      ...UNLISTED_PAGES,
      MISSING_PAGE,
    ]),
  ];
  const unchecked = uncheckedPageRoutes(routes, patterns);
  if (unchecked.length > 0)
    throw new Error(
      `The check renders no page of ${unchecked.join(", ")}. Add one URL for each to UNLISTED_PAGES in scripts/production-routes.mts.`,
    );
  const manifest = JSON.parse(
    await readFile(path.join(FARM_ROOT, "client/.vite/manifest.json"), "utf8"),
  ) as ViteManifest;
  // Each page walks the same chunks, so each one is read and parsed once.
  const clientImports = new Map<string, string[] | undefined>();
  const resolvedPublicRoot = path.resolve(PUBLIC_ROOT);
  const clientModuleImports = (file: string) => {
    if (!clientImports.has(file)) {
      const target = path.resolve(resolvedPublicRoot, file);
      if (
        target !== resolvedPublicRoot &&
        !target.startsWith(`${resolvedPublicRoot}${path.sep}`)
      ) {
        clientImports.set(file, undefined);
        return undefined;
      }
      try {
        clientImports.set(file, staticImports(readFileSync(target, "utf8")));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        clientImports.set(file, undefined);
      }
    }
    return clientImports.get(file);
  };
  console.log(
    `Checking ${routes.length} production pages on ${origins.length} built servers.`,
  );
  // Start full agent markdown on the last server while the others render HTML
  // pages; once it finishes, that server joins the HTML queue.
  const markdownLane = origins.length - 1;
  const markdownTask =
    origins.length > 1 ? getFullMarkdown(origins[markdownLane]!) : undefined;
  const markdownReady = markdownTask?.catch(() => undefined);
  let markdownLaneReleased = markdownReady === undefined;
  let checked = 0;
  let failed = 0;
  const results = await checkInOrder(
    routes,
    origins.length,
    async (route, lane) => {
      if (lane === markdownLane && !markdownLaneReleased) {
        await markdownReady;
        markdownLaneReleased = true;
      }
      try {
        const missing = expectedPageStatus(route) === 404;
        const response = await get(origins[lane]!, route, missing ? 404 : 200);
        if (!response.headers.get("content-type")?.includes("text/html")) {
          await response.body?.cancel();
          throw new Error(`${route} did not return HTML.`);
        }
        const html = await response.text();
        if (!missing && missingPprHeader(route, sitemapPages, response.headers))
          throw new Error(
            "The sitemap lists this page, but the response has no `X-Farm-PPR` header. Export `ppr = true` for a shared shell or add the route to `PER_REQUEST_PAGES` if it must render per request.",
          );
        if (
          html.includes("data-farm-default-error") ||
          /<template\b[^>]*\bdata-msg=/.test(html)
        )
          throw new Error("The response contains a server rendering error.");
        const fallbacks = missingSourceFallbacks(html);
        if (fallbacks.length > 0)
          throw new Error(
            `The page renders files the server could not read: ${fallbacks.join("; ")}. List them in RUNTIME_FILES in scripts/repo-source-output.mts, or read them from generated/.repo-source in production.`,
          );
        const pattern = missing
          ? "/_not-found"
          : matchPageRoute(route, patterns);
        if (!pattern)
          throw new Error(`${route} is absent from Farm's page manifest.`);
        if (
          route === "/docs/manual-installation" &&
          !html.includes("--shiki-dark")
        )
          throw new Error(
            "The built docs page did not highlight its code blocks.",
          );
        return {
          page: {
            route,
            pattern,
            bytes: Buffer.byteLength(html),
            firstLoadChunkPaths: firstLoadAssets(
              html,
              manifest,
              clientModuleImports,
            ),
          },
        };
      } catch (error) {
        failed++;
        return {
          failure: {
            route,
            error: error instanceof Error ? error.message : String(error),
          },
        };
      } finally {
        if (++checked % 100 === 0)
          console.log(
            `Checked ${checked}/${routes.length} production pages: ${failed} failed.`,
          );
      }
    },
  );
  const pages = results.flatMap((result) =>
    "page" in result ? [result.page] : [],
  );
  const failures = results.flatMap((result) =>
    "failure" in result ? [result.failure] : [],
  );
  await writeFile(
    path.join(DIAGNOSTICS_ROOT, "production-errors.json"),
    JSON.stringify(failures, null, 2),
  );
  let markdownError: unknown;
  let markdown: string | undefined;
  if (markdownTask) {
    try {
      markdown = await markdownTask;
    } catch (error) {
      markdownError = error;
    }
  }
  if (failures.length > 0 || markdownError !== undefined) {
    const errors = failures.map(
      ({ route, error }) => new Error(`${route}: ${error}`),
    );
    if (markdownError !== undefined) {
      errors.push(
        new Error(
          `/llms-full.txt: ${markdownError instanceof Error ? markdownError.message : String(markdownError)}`,
        ),
      );
    }
    throw new AggregateError(
      errors,
      `${errors.length} production check(s) failed.`,
    );
  }
  markdown ??= await getFullMarkdown(origins[0]!);
  await mkdir(DIAGNOSTICS_ROOT, { recursive: true });
  await writeFile(
    path.join(DIAGNOSTICS_ROOT, "production-pages.json"),
    JSON.stringify(pages),
  );
  await writeFile(path.join(DIAGNOSTICS_ROOT, "llms-full.txt"), markdown);
  await mkdir(path.dirname(shippedMarkdown), { recursive: true });
  await writeFile(shippedMarkdown, markdown);
  console.log(
    `Checked ${pages.length} production HTML responses and full agent markdown.`,
  );
  const highlights = await saveCodeHighlights(
    path.join(SERVER_ROOT, ".farm/cache/docs-code"),
    CODE_HIGHLIGHT_STORE,
  );
  console.log(
    `Kept ${highlights.used} code highlights for the next build's check.`,
  );
} catch (error) {
  for (const [index, { log }] of servers.entries())
    console.error(
      `${servers.length > 1 ? `Built server ${index + 1}:\n` : ""}${log.output.slice(-12_000)}`,
    );
  throw error;
} finally {
  const peaks = servers.flatMap(({ child }) => {
    try {
      const status = readFileSync(`/proc/${child.pid}/status`, "utf8");
      const kB = Number(/^VmHWM:\s+(\d+) kB$/m.exec(status)?.[1]);
      return Number.isFinite(kB) ? [`${(kB / 1024 ** 2).toFixed(2)} GB`] : [];
    } catch {
      return [];
    }
  });
  if (peaks.length > 0)
    console.log(`Built servers' peak memory: ${peaks.join(", ")}.`);
  process.off("SIGINT", onSignal);
  process.off("SIGTERM", onSignal);
  stopServers();
  const forceKill = setTimeout(() => {
    for (const { child } of servers) {
      if (child.exitCode === null) child.kill("SIGKILL");
    }
  }, 5_000);
  forceKill.unref();
  await Promise.allSettled(servers.map(({ closed }) => closed));
  clearTimeout(forceKill);
}
