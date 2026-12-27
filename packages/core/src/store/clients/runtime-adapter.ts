import type { AssistantClient, ScopesConfig } from "@assistant-ui/store";
import { Derived } from "@assistant-ui/store/client";
import { ModelContext } from "./model-context-client";

export const addMainThreadScopes = (scopes: ScopesConfig): void => {
  scopes.thread ??= Derived({
    source: "threads",
    query: { type: "main" },
    get: (aui) => aui.threads.thread("main"),
  });
  scopes.threadListItem ??= Derived({
    source: "threads",
    query: { type: "main" },
    get: (aui) => aui.threads.item("main"),
  });
  scopes.composer ??= Derived({
    source: "thread",
    query: {},
    get: (aui) => aui.threads.thread("main").composer(),
  });
};

export const addSuggestionsScope = (
  scopes: ScopesConfig,
  parent: AssistantClient,
): void => {
  if (!scopes.suggestions && parent.suggestions.source === null) {
    scopes.suggestions = Derived({
      source: "thread",
      query: {},
      get: (aui) => aui.thread.suggestions(),
    });
  }
};

export const baseRuntimeAdapterTransformScopes = (
  scopes: ScopesConfig,
  parent: AssistantClient,
): void => {
  addMainThreadScopes(scopes);
  if (!scopes.modelContext && parent.modelContext.source === null) {
    scopes.modelContext = ModelContext();
  }
  addSuggestionsScope(scopes, parent);
};
