import type { AssistantClient, ScopesConfig } from "@assistant-ui/store";
import { ModelContext } from "../../store/clients/model-context-client";
import { addSuggestionsScope } from "../../store/clients/runtime-adapter";
import { DataRenderers } from "./DataRenderers";
import { Tools } from "./Tools";

export const addRendererScopes = (
  scopes: ScopesConfig,
  parent: AssistantClient,
): void => {
  if (!scopes.tools && parent.tools.source === null) {
    scopes.tools = Tools({});
  }
  if (!scopes.dataRenderers && parent.dataRenderers.source === null) {
    scopes.dataRenderers = DataRenderers();
  }
};

export const addThreadContextScopes = (
  scopes: ScopesConfig,
  parent: AssistantClient,
): void => {
  if (!scopes.modelContext && parent.modelContext.source === null) {
    scopes.modelContext = ModelContext();
  }
  addRendererScopes(scopes, parent);
  addSuggestionsScope(scopes, parent);
};
