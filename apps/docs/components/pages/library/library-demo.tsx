"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { ElementStates } from "@/components/demo/elements/states/types";
import { ELEMENT_DEMOS } from "@/components/pages/elements/element-demos";
import { BLOCK_DEMOS } from "./blocks/block-demos";
import { WIRED_DEMO_COMPONENTS } from "./wired/wired-demos";
import { THEME_DEMOS } from "./themes/theme-demos";
import { guardLazy } from "@/lib/lazy-component";

/** An /elements state fixture that the Library shows as a variant, being a look rather than a condition. */
function fixture(states: ElementStates, key: string) {
  const Fixture = states.find((state) => state.key === key)?.Component;
  if (!Fixture) throw new Error(`No "${key}" fixture`);
  return Fixture;
}

/** A demo of a UI component the elements install, built on the kit's Base UI flavor. */
function uiDemo(pick: (module: typeof import("./demos/ui")) => ComponentType) {
  return guardLazy(dynamic(() => import("./demos/ui").then(pick)));
}

/** The same demo built on the kit's Radix flavor. */
function radixUiDemo(
  pick: (module: typeof import("./demos/ui-radix")) => ComponentType,
) {
  return guardLazy(dynamic(() => import("./demos/ui-radix").then(pick)));
}

/**
 * The demos the Library adds to `ELEMENT_DEMOS`, keyed by their keys in
 * `LIBRARY_ITEM_DEMOS`. Each is its own `next/dynamic` import, as in
 * `element-demos.tsx`, so a preview page bundles only the demo it shows.
 */
export const LIBRARY_DEMOS: Record<string, ComponentType> = {
  "elements-surfaces": guardLazy(
    dynamic(() => import("./demos/surfaces").then((m) => m.SurfacesDemo)),
  ),
  "base/avatar": uiDemo((m) => m.AvatarDemo),
  "base/badge": uiDemo((m) => m.BadgeDemo),
  "base/badge/icons": uiDemo((m) => m.BadgeIconsDemo),
  "base/badge/links": uiDemo((m) => m.BadgeLinksDemo),
  "base/button": uiDemo((m) => m.ButtonDemo),
  "base/button/sizes": uiDemo((m) => m.ButtonSizesDemo),
  "base/button/icons": uiDemo((m) => m.ButtonIconsDemo),
  "base/command": uiDemo((m) => m.CommandDemo),
  "base/dialog": uiDemo((m) => m.DialogDemo),
  "base/input": uiDemo((m) => m.InputDemo),
  "base/label": uiDemo((m) => m.LabelDemo),
  "base/popover": uiDemo((m) => m.PopoverDemo),
  "base/separator": uiDemo((m) => m.SeparatorDemo),
  "base/sidebar": uiDemo((m) => m.SidebarDemo),
  "base/skeleton": uiDemo((m) => m.SkeletonDemo),
  "base/textarea": uiDemo((m) => m.TextareaDemo),
  "base/tooltip": uiDemo((m) => m.TooltipDemo),
  "radix/avatar": radixUiDemo((m) => m.AvatarDemo),
  "radix/badge": radixUiDemo((m) => m.BadgeDemo),
  "radix/badge/icons": radixUiDemo((m) => m.BadgeIconsDemo),
  "radix/badge/links": radixUiDemo((m) => m.BadgeLinksDemo),
  "radix/button": radixUiDemo((m) => m.ButtonDemo),
  "radix/button/sizes": radixUiDemo((m) => m.ButtonSizesDemo),
  "radix/button/icons": radixUiDemo((m) => m.ButtonIconsDemo),
  "radix/command": radixUiDemo((m) => m.CommandDemo),
  "radix/dialog": radixUiDemo((m) => m.DialogDemo),
  "radix/input": radixUiDemo((m) => m.InputDemo),
  "radix/label": radixUiDemo((m) => m.LabelDemo),
  "radix/popover": radixUiDemo((m) => m.PopoverDemo),
  "radix/separator": radixUiDemo((m) => m.SeparatorDemo),
  "radix/sidebar": radixUiDemo((m) => m.SidebarDemo),
  "radix/tooltip": radixUiDemo((m) => m.TooltipDemo),
  "radix/resizable": radixUiDemo((m) => m.ResizableDemo),
  select: guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectSample,
      ),
    ),
  ),
  "select/groups": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectGroupsSample,
      ),
    ),
  ),
  "select/sizes": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectSizesSample,
      ),
    ),
  ),
  "select/placeholder": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectPlaceholderSample,
      ),
    ),
  ),
  "select/disabled-items": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectDisabledItemsSample,
      ),
    ),
  ),
  "select/disabled": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectDisabledSample,
      ),
    ),
  ),
  "select/scrollable": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/select").then(
        (m) => m.SelectScrollableSample,
      ),
    ),
  ),
  tabs: guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then((m) => m.TabsSample),
    ),
  ),
  "tabs/variants": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then(
        (m) => m.TabsVariantsSample,
      ),
    ),
  ),
  "tabs/icons": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then(
        (m) => m.TabsWithIconsSample,
      ),
    ),
  ),
  "tabs/controlled": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then(
        (m) => m.TabsControlledSample,
      ),
    ),
  ),
  "tabs/links": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/tabs").then(
        (m) => m.TabsAsLinkSample,
      ),
    ),
  ),
  accordion: guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionSample,
      ),
    ),
  ),
  "accordion/multiple": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionMultipleSample,
      ),
    ),
  ),
  "accordion/icons": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionWithIconsSample,
      ),
    ),
  ),
  "accordion/controlled": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionControlledSample,
      ),
    ),
  ),
  "accordion/faq": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/accordion").then(
        (m) => m.AccordionFAQSample,
      ),
    ),
  ),
  "diff-viewer": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerSample,
      ),
    ),
  ),
  "diff-viewer/split": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerSplitSample,
      ),
    ),
  ),
  "diff-viewer/view-modes": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerViewModesSample,
      ),
    ),
  ),
  "diff-viewer/variants": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerVariantsSample,
      ),
    ),
  ),
  "diff-viewer/sizes": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/diff-viewer").then(
        (m) => m.DiffViewerSizesSample,
      ),
    ),
  ),
  "dot-matrix": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/dot-matrix").then(
        (m) => m.DotMatrixSample,
      ),
    ),
  ),
  "dot-matrix/lifecycle": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/dot-matrix").then(
        (m) => m.DotMatrixLifecycleSample,
      ),
    ),
  ),
  "dot-matrix/inline": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/dot-matrix").then(
        (m) => m.DotMatrixInlineSample,
      ),
    ),
  ),
  "dot-matrix/sizes": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/dot-matrix").then(
        (m) => m.DotMatrixSizesSample,
      ),
    ),
  ),
  "number-roll": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/number-roll").then(
        (m) => m.NumberRollSample,
      ),
    ),
  ),
  "number-roll/compact": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/number-roll").then(
        (m) => m.NumberRollCompactSample,
      ),
    ),
  ),
  "number-roll/format": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/number-roll").then(
        (m) => m.NumberRollFormatSample,
      ),
    ),
  ),
  "number-roll/live": guardLazy(
    dynamic(() =>
      import("@/components/pages/docs/samples/number-roll").then(
        (m) => m.NumberRollLiveSample,
      ),
    ),
  ),
  direction: guardLazy(
    dynamic(() => import("./demos/direction").then((m) => m.DirectionDemo)),
  ),
  "eve-ask-question": guardLazy(
    dynamic(() =>
      import("./demos/eve-ask-question").then((m) => m.EveAskQuestionDemo),
    ),
  ),
  "elements-collapsible-root": guardLazy(
    dynamic(() =>
      import("./demos/collapsible-root").then((m) => m.CollapsibleRootDemo),
    ),
  ),
  "elements-context-display": guardLazy(
    dynamic(() =>
      import("./demos/context-display").then((m) => m.ContextDisplayDemo),
    ),
  ),
  "elements-directive-text": guardLazy(
    dynamic(() =>
      import("./demos/directive-text").then((m) => m.DirectiveTextDemo),
    ),
  ),
  "elements-generative-markdown": guardLazy(
    dynamic(() =>
      import("./demos/generative-markdown").then(
        (m) => m.GenerativeMarkdownDemo,
      ),
    ),
  ),
  "elements-mermaid-diagram": guardLazy(
    dynamic(() =>
      import("./demos/mermaid-diagram").then((m) => m.MermaidDiagramDemo),
    ),
  ),
  "elements-reasoning": guardLazy(
    dynamic(() => import("./demos/reasoning").then((m) => m.ReasoningDemo)),
  ),
  "elements-shiki-highlighter": guardLazy(
    dynamic(() =>
      import("./demos/shiki-highlighter").then((m) => m.ShikiHighlighterDemo),
    ),
  ),
  "thinking-indicator/timer": guardLazy(
    dynamic(() =>
      import("./demos/thinking-indicator").then(
        (m) => m.ThinkingIndicatorTimerDemo,
      ),
    ),
  ),
  "tooltip-icon-button/destructive": guardLazy(
    dynamic(() =>
      import("./demos/tooltip-icon-button").then(
        (m) => m.TooltipIconButtonDestructiveDemo,
      ),
    ),
  ),
  "logos/small": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/states/logos").then((m) =>
        fixture(m.states, "small"),
      ),
    ),
  ),
  "logos/labels": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/states/logos").then((m) =>
        fixture(m.states, "with-labels"),
      ),
    ),
  ),
  "logos/tinted": guardLazy(
    dynamic(() =>
      import("@/components/demo/elements/states/logos").then((m) =>
        fixture(m.states, "tinted"),
      ),
    ),
  ),
  "elements-trace": guardLazy(
    dynamic(() => import("./demos/trace").then((m) => m.TraceDemo)),
  ),
  "elements-trace/failed": guardLazy(
    dynamic(() => import("./demos/trace").then((m) => m.TraceFailedDemo)),
  ),
  "elements-trace/error": guardLazy(
    dynamic(() => import("./demos/trace").then((m) => m.TraceErrorDemo)),
  ),
  "atif-ui-waterfall": guardLazy(
    dynamic(() => import("./demos/atif-ui").then((m) => m.WaterfallDemo)),
  ),
  "atif-ui-waterfall/failed": guardLazy(
    dynamic(() => import("./demos/atif-ui").then((m) => m.WaterfallFailedDemo)),
  ),
  "primitive-action-bar": guardLazy(
    dynamic(() =>
      import("./demos/primitives/action-bar").then(
        (m) => m.PrimitiveActionBarDemo,
      ),
    ),
  ),
  "primitive-assistant-modal": guardLazy(
    dynamic(() =>
      import("./demos/primitives/assistant-modal").then(
        (m) => m.PrimitiveAssistantModalDemo,
      ),
    ),
  ),
  "primitive-attachment": guardLazy(
    dynamic(() =>
      import("./demos/primitives/attachment").then(
        (m) => m.PrimitiveAttachmentDemo,
      ),
    ),
  ),
  "primitive-branch-picker": guardLazy(
    dynamic(() =>
      import("./demos/primitives/branch-picker").then(
        (m) => m.PrimitiveBranchPickerDemo,
      ),
    ),
  ),
  "primitive-chain-of-thought": guardLazy(
    dynamic(() =>
      import("./demos/primitives/chain-of-thought").then(
        (m) => m.PrimitiveChainOfThoughtDemo,
      ),
    ),
  ),
  "primitive-composer": guardLazy(
    dynamic(() =>
      import("./demos/primitives/composer").then(
        (m) => m.PrimitiveComposerDemo,
      ),
    ),
  ),
  "primitive-error": guardLazy(
    dynamic(() =>
      import("./demos/primitives/error").then((m) => m.PrimitiveErrorDemo),
    ),
  ),
  "primitive-message": guardLazy(
    dynamic(() =>
      import("./demos/primitives/message").then((m) => m.PrimitiveMessageDemo),
    ),
  ),
  "primitive-selection-toolbar": guardLazy(
    dynamic(() =>
      import("./demos/primitives/selection-toolbar").then(
        (m) => m.PrimitiveSelectionToolbarDemo,
      ),
    ),
  ),
  "primitive-suggestion": guardLazy(
    dynamic(() =>
      import("./demos/primitives/suggestion").then(
        (m) => m.PrimitiveSuggestionDemo,
      ),
    ),
  ),
  "primitive-thread": guardLazy(
    dynamic(() =>
      import("./demos/primitives/thread").then((m) => m.PrimitiveThreadDemo),
    ),
  ),
  "primitive-thread-list": guardLazy(
    dynamic(() =>
      import("./demos/primitives/thread-list").then(
        (m) => m.PrimitiveThreadListDemo,
      ),
    ),
  ),
};

/** One Library preview; `demo` is its key in `LIBRARY_DEMOS` or `ELEMENT_DEMOS`. */
export function LibraryDemo({ demo }: { demo: string }) {
  const Demo =
    LIBRARY_DEMOS[demo] ??
    ELEMENT_DEMOS[demo] ??
    WIRED_DEMO_COMPONENTS[demo] ??
    BLOCK_DEMOS[demo] ??
    THEME_DEMOS[demo];
  if (!Demo) throw new Error(`Missing Library demo: ${demo}`);
  // A docs sample draws its own bordered frame, which the Library's stage replaces.
  return (
    <div className="contents [&_.not-prose]:my-0 [&_.not-prose>.rounded-document]:rounded-none [&_.not-prose>.rounded-document]:border-0">
      <Demo />
    </div>
  );
}
