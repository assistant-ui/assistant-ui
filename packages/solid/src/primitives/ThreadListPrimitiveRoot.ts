import { createComponent, merge } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import {
  createThreadListCollection,
  ThreadListCollectionContext,
} from "./threadListFocusGroup";

/** Provides the thread list's keyboard navigation collection in a div. */
export const ThreadListPrimitiveRoot = (
  props: JSX.HTMLAttributes<HTMLDivElement>,
): JSX.Element => {
  const collection = createThreadListCollection();
  return createComponent(ThreadListCollectionContext, {
    value: collection,
    get children() {
      return createComponent(Dynamic, merge(props, { component: "div" }));
    },
  });
};
