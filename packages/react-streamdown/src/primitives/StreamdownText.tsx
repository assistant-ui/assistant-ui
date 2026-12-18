"use client";

import { useMessagePartText, useSmooth } from "@assistant-ui/react";
import { harden } from "rehype-harden";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, {
  defaultSchema,
  type Options as SanitizeSchema,
} from "rehype-sanitize";
import {
  Streamdown,
  StreamdownContext,
  defaultComponents,
  defaultRehypePlugins,
  type StreamdownProps,
} from "streamdown";
import {
  type ComponentProps,
  type ComponentRef,
  type FC,
  type MouseEvent as ReactMouseEvent,
  forwardRef,
  memo,
  useContext,
  useDeferredValue,
  useMemo,
} from "react";
import { CodeAdapterContext } from "../adapters/code-adapter";
import { useAdaptedComponents } from "../adapters/components-adapter";
import { DEFAULT_SHIKI_THEME, mergePlugins } from "../defaults";
import { tailBoundedRemend } from "../remend";
import { useStableProps } from "../useStableProps";
import type {
  AllowedTags,
  RemendConfig,
  SecurityConfig,
  StreamdownTextPrimitiveProps,
} from "../types";

type StreamdownTextPrimitiveElement = ComponentRef<"div">;

type StreamdownBodyProps = Omit<StreamdownProps, "children"> & {
  text: string;
  shouldTailRemend: boolean;
  remendConfig: RemendConfig | undefined;
};

const useRepairedText = (
  text: string,
  shouldTailRemend: boolean,
  remendConfig: RemendConfig | undefined,
) =>
  useMemo(
    () => (shouldTailRemend ? tailBoundedRemend(text, remendConfig) : text),
    [shouldTailRemend, text, remendConfig],
  );

// Streamdown reparses the whole accumulated text on every render, so the urgent
// pass of a deferred pair would parse text the previous commit already parsed.
// Memoizing the body turns that pass into a bail-out.
const MemoizedStreamdownBody: FC<StreamdownBodyProps> = memo(
  ({ text, shouldTailRemend, remendConfig, ...props }) => {
    const repairedText = useRepairedText(text, shouldTailRemend, remendConfig);
    return <Streamdown {...props}>{repairedText}</Streamdown>;
  },
);
MemoizedStreamdownBody.displayName = "MemoizedStreamdownBody";

// `useDeferredValue` schedules a second render pass whenever its input changes,
// so the deferred path lives in its own component and `defer={false}` never
// mounts it. The repair stays below the deferral so it runs in the deferred
// pass rather than on the urgent one.
const DeferredStreamdownBody: FC<StreamdownBodyProps> = ({
  text,
  shouldTailRemend,
  remendConfig,
  ...props
}) => {
  const deferredText = useDeferredValue(text);
  return (
    <MemoizedStreamdownBody
      text={deferredText}
      shouldTailRemend={shouldTailRemend}
      remendConfig={remendConfig}
      {...props}
    />
  );
};

// Streamdown extends the default sanitize schema without exporting it, so it is
// read back off its own plugin set; a copy would fall behind on a bump. An
// unrecognized shape falls back to that default, which hast-util-sanitize
// shallow-merges, so a partial schema here would strip every unlisted tag.
const sanitizeEntry: unknown = defaultRehypePlugins["sanitize"];

// Streamdown clears the clobber prefix, so an `id` or `name` from model output
// would land on the element as written and could shadow properties of
// `document` or `window`. Every id and name gets this prefix, and in-page
// links reach the ids through followPrefixedFragment. rehype-harden then drops
// `name` on the tags where it reaches `document` or `window` (img, a, form and
// the like) and `id` on object, embed and map.
const CLOBBER_PREFIX = "user-content-";

const streamdownSanitizeSchema: SanitizeSchema = {
  ...((Array.isArray(sanitizeEntry)
    ? sanitizeEntry[1]
    : defaultSchema) as SanitizeSchema),
  clobberPrefix: CLOBBER_PREFIX,
};

/**
 * In-page links keep the `#id` the markdown wrote, while the sanitize step
 * prefixes the ids they point at. Streamdown renders each block on its own, so
 * a link and its target are often in different trees and cannot be matched
 * while rendering. A click on `#id` moves focus and scroll to
 * `user-content-id` when the message has that id. It leaves the URL alone, so
 * a host's hash router is not affected. Only anchors get here, which is why
 * InPageLink keeps `#` links out of `linkSafety`. The prefixed id wins over an
 * exact match, because the exact
 * match is usually a different model id that sanitize prefixed (footnotes are
 * the common case). Otherwise the browser handles the link as written, which
 * reaches ids a custom plugin added unprefixed.
 */
function followPrefixedFragment(event: ReactMouseEvent<HTMLDivElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  const anchor = (event.target as Element | null)?.closest?.("a[href^='#']");
  if (!anchor || !event.currentTarget.contains(anchor)) return;
  let id: string;
  try {
    id = decodeURIComponent(anchor.getAttribute("href")?.slice(1) ?? "");
  } catch {
    return;
  }
  if (!id) return;
  const target = [...event.currentTarget.querySelectorAll("[id]")].find(
    (element) => element.id === CLOBBER_PREFIX + id,
  );
  if (!target) return;
  event.preventDefault();
  if (target instanceof HTMLElement || target instanceof SVGElement) {
    // Elements that cannot take focus get tabindex -1, which makes them a
    // focus target without adding them to the tab order.
    if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) {
      target.tabIndex = -1;
    }
    target.focus({ preventScroll: true });
  }
  target.scrollIntoView?.();
}

const DefaultLink = defaultComponents.a;

/**
 * With `linkSafety` on, Streamdown's link renders a button whose click opens
 * the external-link dialog and then a new tab, and it drops the anchor's `id`
 * and `aria-*` attributes. A `#` link stays inside the message, so it renders
 * as Streamdown's link with `linkSafety` off: an anchor that
 * followPrefixedFragment handles.
 */
const InPageLink: FC<ComponentProps<typeof DefaultLink>> = (props) => {
  const context = useContext(StreamdownContext);
  const withoutLinkSafety = useMemo(
    () => ({ ...context, linkSafety: undefined }),
    [context],
  );
  if (!context.linkSafety?.enabled || !props.href?.startsWith("#")) {
    return <DefaultLink {...props} />;
  }
  return (
    <StreamdownContext.Provider value={withoutLinkSafety}>
      <DefaultLink {...props} />
    </StreamdownContext.Provider>
  );
};

function buildSecuritySanitizeSchema(
  allowedTags: AllowedTags | undefined,
): SanitizeSchema {
  if (!allowedTags || Object.keys(allowedTags).length === 0) {
    return streamdownSanitizeSchema;
  }

  return {
    ...streamdownSanitizeSchema,
    tagNames: [
      ...(streamdownSanitizeSchema.tagNames ?? []),
      ...Object.keys(allowedTags),
    ],
    attributes: {
      ...streamdownSanitizeSchema.attributes,
      ...allowedTags,
    },
  };
}

// unified holds a single entry per plugin function. A second use of the same
// function adds no step; its options are deep-merged into the first entry's.
// These wrappers give the built-in sanitize and harden steps a function of
// their own, so a `rehype-sanitize` or `rehype-harden` in `rehypePlugins`
// stays a separate, later step and its options are not merged into the
// built-in ones or into the schema shared between instances. `rehypeRaw` is
// used as imported: Streamdown finds it by identity to parse raw HTML.
const securitySanitize: typeof rehypeSanitize = (schema) =>
  rehypeSanitize(schema);
const securityHarden: typeof harden = (options) => harden(options);

function buildSecurityRehypePlugins(
  security: SecurityConfig,
  allowedTags: AllowedTags | undefined,
): NonNullable<StreamdownProps["rehypePlugins"]> {
  return [
    rehypeRaw,
    [securitySanitize, buildSecuritySanitizeSchema(allowedTags)],
    [
      securityHarden,
      {
        allowedImagePrefixes: security.allowedImagePrefixes ?? ["*"],
        allowedLinkPrefixes: security.allowedLinkPrefixes ?? ["*"],
        allowedProtocols: security.allowedProtocols ?? ["*"],
        allowDataImages: security.allowDataImages ?? true,
        defaultOrigin: security.defaultOrigin,
        blockedLinkClass: security.blockedLinkClass,
        blockedImageClass: security.blockedImageClass,
      },
    ],
  ];
}

/**
 * A primitive component for rendering markdown text using Streamdown.
 *
 * Streamdown is optimized for AI-powered streaming with features like:
 * - Block-based rendering for better streaming performance
 * - Incomplete markdown handling via remend
 * - Built-in syntax highlighting via Shiki
 * - Math, Mermaid, and CJK support via plugins
 *
 * @example
 * ```tsx
 * // Basic usage
 * <StreamdownTextPrimitive />
 *
 * // With plugins
 * import { code } from "@streamdown/code";
 * import { math } from "@streamdown/math";
 *
 * <StreamdownTextPrimitive
 *   plugins={{ code, math }}
 *   shikiTheme={["github-light", "github-dark"]}
 * />
 *
 * // Disable a specific plugin
 * <StreamdownTextPrimitive plugins={{ code: false }} />
 *
 * // Migration from react-markdown (compatibility mode)
 * <StreamdownTextPrimitive
 *   components={{
 *     SyntaxHighlighter: MySyntaxHighlighter,
 *     CodeHeader: MyCodeHeader,
 *   }}
 *   componentsByLanguage={{
 *     mermaid: { SyntaxHighlighter: MermaidRenderer }
 *   }}
 * />
 * ```
 */
export const StreamdownTextPrimitive = forwardRef<
  StreamdownTextPrimitiveElement,
  StreamdownTextPrimitiveProps
>(
  (
    {
      // assistant-ui compatibility props
      components,
      componentsByLanguage,
      preprocess,
      defer = false,
      smooth = false,

      // plugin configuration
      plugins: userPlugins,

      // container props
      containerProps,
      containerClassName,

      // streamdown native props (explicitly listed for documentation)
      caret,
      controls,
      linkSafety,
      remend,
      mermaid,
      parseIncompleteMarkdown,
      allowedTags,
      remarkRehypeOptions,
      rehypePlugins: userRehypePlugins,
      security,
      BlockComponent,
      parseMarkdownIntoBlocksFn,

      // streamdown props
      mode = "streaming",
      className,
      shikiTheme,
      ...streamdownProps
    },
    ref,
  ) => {
    const messagePart = useMessagePartText();

    const { text: revealedText, status } = useSmooth(messagePart, smooth);

    // Smoothing tracks what it has already revealed and restarts from empty when
    // the text it receives stops extending that prefix. A preprocess rewrite
    // fires on a closing token and so rewrites already-revealed characters, so it
    // runs on the revealed text rather than ahead of the reveal.
    const text = useMemo(
      () => (preprocess ? preprocess(revealedText) : revealedText),
      [preprocess, revealedText],
    );

    const repairDisabled =
      parseIncompleteMarkdown === false || status.type === "complete";
    const shouldTailRemend =
      mode === "streaming" && !repairDisabled && !parseMarkdownIntoBlocksFn;
    const resolvedParseIncomplete =
      repairDisabled || shouldTailRemend ? false : parseIncompleteMarkdown;

    const resolvedPlugins = useMemo(() => {
      const merged = mergePlugins(userPlugins);
      return Object.keys(merged).length > 0 ? merged : undefined;
    }, [userPlugins]);

    const resolvedShikiTheme = useMemo(
      () =>
        shikiTheme ?? (resolvedPlugins?.code ? DEFAULT_SHIKI_THEME : undefined),
      [shikiTheme, resolvedPlugins?.code],
    );

    // The documented usage of `components` is an inline object literal, so the
    // adapted map is stabilized here; a fresh identity would defeat the
    // memoized body.
    const adapted = useAdaptedComponents({ components, componentsByLanguage });
    const mergedComponents = useStableProps(
      adapted.components.a
        ? adapted.components
        : { ...adapted.components, a: InPageLink },
    );

    const containerClass = useMemo(() => {
      const classes = [containerClassName, containerProps?.className]
        .filter(Boolean)
        .join(" ");
      return classes || undefined;
    }, [containerClassName, containerProps?.className]);

    // The sanitize pipeline always runs first: custom plugins extend it rather
    // than replace it, and without `security` it uses Streamdown's allow-all
    // URL policy.
    // Inline `security`, `allowedTags` and `rehypePlugins` values are fresh
    // every render, so the pipeline is keyed on their content and the merged
    // list keeps its entries' identities; otherwise the memoized body would
    // re-parse on every render.
    const securityKey = JSON.stringify([security ?? {}, allowedTags ?? null]);
    const securityPlugins = useMemo(
      () => buildSecurityRehypePlugins(security ?? {}, allowedTags),
      // oxlint-disable-next-line react-hooks/exhaustive-deps -- securityKey is the content of security and allowedTags
      [securityKey],
    );
    const rehypePlugins = useMemo(
      () => [...securityPlugins, ...(userRehypePlugins ?? [])],
      [securityPlugins, userRehypePlugins],
    );

    const optionalProps = {
      ...(className && { className }),
      ...(caret && { caret }),
      ...(controls !== undefined && { controls }),
      ...(linkSafety && { linkSafety }),
      ...(remend && { remend }),
      ...(mermaid && { mermaid }),
      ...(resolvedParseIncomplete !== undefined && {
        parseIncompleteMarkdown: resolvedParseIncomplete,
      }),
      ...(allowedTags && { allowedTags }),
      ...(resolvedPlugins && { plugins: resolvedPlugins }),
      ...(resolvedShikiTheme && { shikiTheme: resolvedShikiTheme }),
      ...(remarkRehypeOptions && { remarkRehypeOptions }),
      rehypePlugins,
      ...(BlockComponent && { BlockComponent }),
      ...(parseMarkdownIntoBlocksFn && { parseMarkdownIntoBlocksFn }),
    };

    const Body = defer ? DeferredStreamdownBody : MemoizedStreamdownBody;
    // An inline option object is a fresh value every render, which would give
    // the memoized body a new prop identity and defeat its bail-out.
    const bodyProps = useStableProps({
      ...optionalProps,
      ...streamdownProps,
    });

    return (
      <div
        ref={ref}
        data-status={status.type}
        {...containerProps}
        className={containerClass}
        onClick={(event) => {
          containerProps?.onClick?.(event);
          followPrefixedFragment(event);
        }}
      >
        <CodeAdapterContext.Provider value={adapted.codeAdapter}>
          <Body
            text={text}
            shouldTailRemend={shouldTailRemend}
            remendConfig={bodyProps.remend}
            mode={mode}
            isAnimating={status.type === "running"}
            components={mergedComponents}
            {...bodyProps}
          />
        </CodeAdapterContext.Provider>
      </div>
    );
  },
);

StreamdownTextPrimitive.displayName = "StreamdownTextPrimitive";
