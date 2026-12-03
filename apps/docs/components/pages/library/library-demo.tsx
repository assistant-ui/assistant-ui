"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { ElementStates } from "@/components/demo/elements/states/types";
import { ELEMENT_DEMOS } from "@/components/pages/elements/element-demos";
import { BLOCK_DEMOS } from "./blocks/block-demos";
import { WIRED_DEMO_COMPONENTS } from "./wired/wired-demos";
import { THEME_DEMOS } from "./themes/theme-demos";

/** A docs primitive sample, at the width it has on its docs page. */
function primitiveSample(load: () => Promise<ComponentType>) {
  return dynamic(() =>
    load().then(
      (Sample) =>
        function PrimitiveSample() {
          return (
            <div className="w-full max-w-2xl">
              <Sample />
            </div>
          );
        },
    ),
  );
}

/** An /elements state fixture that the Library shows as a variant, being a look rather than a condition. */
function fixtureDemo(load: () => Promise<ElementStates>, key: string) {
  return dynamic(() =>
    load().then((states) => {
      const Fixture = states.find((state) => state.key === key)?.Component;
      if (!Fixture) throw new Error(`No "${key}" fixture`);
      return Fixture;
    }),
  );
}

/**
 * The demos the Library adds to `ELEMENT_DEMOS`, keyed by their keys in
 * `LIBRARY_ITEM_DEMOS`. Each is its own `next/dynamic` import, as in
 * `element-demos.tsx`, so a preview page bundles only the demo it shows.
 */
export const LIBRARY_DEMOS: Record<string, ComponentType> = {
  select: dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectSample,
    ),
  ),
  "select/groups": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectGroupsSample,
    ),
  ),
  "select/sizes": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectSizesSample,
    ),
  ),
  "select/placeholder": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectPlaceholderSample,
    ),
  ),
  "select/disabled-items": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectDisabledItemsSample,
    ),
  ),
  "select/disabled": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectDisabledSample,
    ),
  ),
  "select/scrollable": dynamic(() =>
    import("@/components/pages/docs/samples/select").then(
      (m) => m.SelectScrollableSample,
    ),
  ),
  tabs: dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then((m) => m.TabsSample),
  ),
  "tabs/variants": dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then(
      (m) => m.TabsVariantsSample,
    ),
  ),
  "tabs/icons": dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then(
      (m) => m.TabsWithIconsSample,
    ),
  ),
  "tabs/controlled": dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then(
      (m) => m.TabsControlledSample,
    ),
  ),
  "tabs/links": dynamic(() =>
    import("@/components/pages/docs/samples/tabs").then(
      (m) => m.TabsAsLinkSample,
    ),
  ),
  accordion: dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionSample,
    ),
  ),
  "accordion/multiple": dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionMultipleSample,
    ),
  ),
  "accordion/icons": dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionWithIconsSample,
    ),
  ),
  "accordion/controlled": dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionControlledSample,
    ),
  ),
  "accordion/faq": dynamic(() =>
    import("@/components/pages/docs/samples/accordion").then(
      (m) => m.AccordionFAQSample,
    ),
  ),
  badge: dynamic(() =>
    import("@/components/pages/docs/samples/badge").then((m) => m.BadgeSample),
  ),
  "badge/icons": dynamic(() =>
    import("@/components/pages/docs/samples/badge").then(
      (m) => m.BadgeWithIconSample,
    ),
  ),
  "badge/links": dynamic(() =>
    import("@/components/pages/docs/samples/badge").then(
      (m) => m.BadgeAsLinkSample,
    ),
  ),
  "badge/animated": dynamic(() =>
    import("@/components/pages/docs/samples/badge").then(
      (m) => m.BadgeAnimatedSample,
    ),
  ),
  "diff-viewer": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerSample,
    ),
  ),
  "diff-viewer/split": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerSplitSample,
    ),
  ),
  "diff-viewer/view-modes": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerViewModesSample,
    ),
  ),
  "diff-viewer/variants": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerVariantsSample,
    ),
  ),
  "diff-viewer/sizes": dynamic(() =>
    import("@/components/pages/docs/samples/diff-viewer").then(
      (m) => m.DiffViewerSizesSample,
    ),
  ),
  "dot-matrix": dynamic(() =>
    import("@/components/pages/docs/samples/dot-matrix").then(
      (m) => m.DotMatrixSample,
    ),
  ),
  "dot-matrix/lifecycle": dynamic(() =>
    import("@/components/pages/docs/samples/dot-matrix").then(
      (m) => m.DotMatrixLifecycleSample,
    ),
  ),
  "dot-matrix/inline": dynamic(() =>
    import("@/components/pages/docs/samples/dot-matrix").then(
      (m) => m.DotMatrixInlineSample,
    ),
  ),
  "dot-matrix/sizes": dynamic(() =>
    import("@/components/pages/docs/samples/dot-matrix").then(
      (m) => m.DotMatrixSizesSample,
    ),
  ),
  "number-roll": dynamic(() =>
    import("@/components/pages/docs/samples/number-roll").then(
      (m) => m.NumberRollSample,
    ),
  ),
  "number-roll/compact": dynamic(() =>
    import("@/components/pages/docs/samples/number-roll").then(
      (m) => m.NumberRollCompactSample,
    ),
  ),
  "number-roll/format": dynamic(() =>
    import("@/components/pages/docs/samples/number-roll").then(
      (m) => m.NumberRollFormatSample,
    ),
  ),
  "number-roll/live": dynamic(() =>
    import("@/components/pages/docs/samples/number-roll").then(
      (m) => m.NumberRollLiveSample,
    ),
  ),
  direction: dynamic(() =>
    import("./demos/direction").then((m) => m.DirectionDemo),
  ),
  "eve-ask-question": dynamic(() =>
    import("./demos/eve-ask-question").then((m) => m.EveAskQuestionDemo),
  ),
  "elements-collapsible-root": dynamic(() =>
    import("./demos/collapsible-root").then((m) => m.CollapsibleRootDemo),
  ),
  "elements-context-display": dynamic(() =>
    import("./demos/context-display").then((m) => m.ContextDisplayDemo),
  ),
  "elements-directive-text": dynamic(() =>
    import("./demos/directive-text").then((m) => m.DirectiveTextDemo),
  ),
  "elements-generative-markdown": dynamic(() =>
    import("./demos/generative-markdown").then((m) => m.GenerativeMarkdownDemo),
  ),
  "elements-mermaid-diagram": dynamic(() =>
    import("./demos/mermaid-diagram").then((m) => m.MermaidDiagramDemo),
  ),
  "elements-reasoning": dynamic(() =>
    import("./demos/reasoning").then((m) => m.ReasoningDemo),
  ),
  "elements-shiki-highlighter": dynamic(() =>
    import("./demos/shiki-highlighter").then((m) => m.ShikiHighlighterDemo),
  ),
  "thinking-indicator/timer": dynamic(() =>
    import("./demos/thinking-indicator").then(
      (m) => m.ThinkingIndicatorTimerDemo,
    ),
  ),
  "tooltip-icon-button/destructive": dynamic(() =>
    import("./demos/tooltip-icon-button").then(
      (m) => m.TooltipIconButtonDestructiveDemo,
    ),
  ),
  "logos/small": fixtureDemo(
    () =>
      import("@/components/demo/elements/states/logos").then((m) => m.states),
    "small",
  ),
  "logos/labels": fixtureDemo(
    () =>
      import("@/components/demo/elements/states/logos").then((m) => m.states),
    "with-labels",
  ),
  "logos/tinted": fixtureDemo(
    () =>
      import("@/components/demo/elements/states/logos").then((m) => m.states),
    "tinted",
  ),
  "primitive-action-bar": primitiveSample(() =>
    import("@/components/pages/docs/samples/action-bar-primitive").then(
      (m) => m.ActionBarPrimitiveSample,
    ),
  ),
  "primitive-branch-picker": primitiveSample(() =>
    import("@/components/pages/docs/samples/branch-picker-primitive").then(
      (m) => m.BranchPickerPrimitiveSample,
    ),
  ),
  "primitive-chain-of-thought": primitiveSample(() =>
    import("@/components/pages/docs/samples/chain-of-thought-primitive").then(
      (m) => m.ChainOfThoughtPrimitiveSample,
    ),
  ),
  "primitive-composer": primitiveSample(() =>
    import("@/components/pages/docs/samples/composer-primitive").then(
      (m) => m.ComposerPrimitiveSample,
    ),
  ),
  "primitive-error": primitiveSample(() =>
    import("@/components/pages/docs/samples/error-primitive").then(
      (m) => m.ErrorPrimitiveSample,
    ),
  ),
  "primitive-message": primitiveSample(() =>
    import("@/components/pages/docs/samples/message-primitive").then(
      (m) => m.MessagePrimitiveSample,
    ),
  ),
  "primitive-selection-toolbar": primitiveSample(() =>
    import("@/components/pages/docs/samples/selection-toolbar-primitive").then(
      (m) => m.SelectionToolbarPrimitiveSample,
    ),
  ),
  "primitive-suggestion": primitiveSample(() =>
    import("@/components/pages/docs/samples/suggestion-primitive").then(
      (m) => m.SuggestionPrimitiveSample,
    ),
  ),
  "primitive-thread-list": primitiveSample(() =>
    import("@/components/pages/docs/samples/thread-list-primitive").then(
      (m) => m.ThreadListPrimitiveSample,
    ),
  ),
  "primitive-thread": primitiveSample(() =>
    import("@/components/pages/docs/samples/thread-primitive").then(
      (m) => m.ThreadPrimitiveSample,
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
  return <Demo />;
}
