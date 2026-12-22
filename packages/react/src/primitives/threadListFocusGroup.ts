"use client";

import { Collection } from "radix-ui/internal";
import { createContext, useContext, type RefObject } from "react";

// Named through radix-ui: the inferred type refers to @radix-ui/react-context,
// which this package does not depend on.
type ThreadListCollectionParts = ReturnType<
  typeof Collection.createCollection<HTMLButtonElement>
>;

const [collection, useThreadListCollection]: ThreadListCollectionParts =
  Collection.createCollection<HTMLButtonElement>("ThreadList");

export const ThreadListCollection = collection;
export { useThreadListCollection };

type ThreadListItemFocus = {
  triggerRef: RefObject<HTMLButtonElement | null>;
  moreRef: RefObject<HTMLButtonElement | null>;
};

const ThreadListItemFocusContext = createContext<ThreadListItemFocus | null>(
  null,
);

export const ThreadListItemFocusProvider = ThreadListItemFocusContext.Provider;

export const useThreadListItemFocus = (): ThreadListItemFocus | null =>
  useContext(ThreadListItemFocusContext);
