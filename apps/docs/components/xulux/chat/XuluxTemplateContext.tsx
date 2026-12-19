"use client";

import type { SelectedTemplateContext } from "../XuluxApp";
import { createContext, useContext, type ReactNode } from "react";
import {
  XuluxTemplateCatalogContext,
  useXuluxTemplateCatalogState,
} from "../templates/useXuluxTemplateCatalog";

const XuluxTemplateContext = createContext<SelectedTemplateContext | null>(
  null,
);

export function XuluxTemplateProvider({
  template,
  children,
}: {
  template: SelectedTemplateContext | null;
  children: ReactNode;
}) {
  const catalog = useXuluxTemplateCatalogState();
  return (
    <XuluxTemplateContext.Provider value={template}>
      <XuluxTemplateCatalogContext.Provider value={catalog}>
        {children}
      </XuluxTemplateCatalogContext.Provider>
    </XuluxTemplateContext.Provider>
  );
}

export function useXuluxTemplateContext(): SelectedTemplateContext | null {
  return useContext(XuluxTemplateContext);
}
