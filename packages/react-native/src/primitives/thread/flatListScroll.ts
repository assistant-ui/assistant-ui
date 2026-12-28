import {
  type ForwardedRef,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  type FlatList,
  type FlatListProps,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useAui, useAuiEvent, useAuiState } from "@assistant-ui/store";

export type FlatListHistory = {
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => void;
};

const AT_BOTTOM_THRESHOLD = 4;

/** `history` when given, else the runtime's earlier-message paging. */
export const useThreadHistory = (history: FlatListHistory | undefined) => {
  const aui = useAui();
  const hasEarlier = useAuiState((s) => s.thread.hasEarlier);
  const isLoadingEarlier = useAuiState((s) => s.thread.isLoadingEarlier);
  const runtimeHistory = useMemo<FlatListHistory | undefined>(
    () =>
      hasEarlier || isLoadingEarlier
        ? {
            hasMore: hasEarlier,
            isLoadingMore: isLoadingEarlier,
            loadMore: () => {
              void aui.thread.loadEarlier();
            },
          }
        : undefined,
    [aui, hasEarlier, isLoadingEarlier],
  );
  return history ?? runtimeHistory;
};

export const useHistoryLoad = <TInfo>(
  history: FlatListHistory | undefined,
  onReached: ((info: TInfo) => void) | undefined,
) => {
  const loadRequestedRef = useRef(false);
  const hasMore = history?.hasMore ?? false;
  const isLoadingMore = history?.isLoadingMore ?? false;

  // The latch is scoped to one commit so a no-op load cannot disable paging.
  useEffect(() => {
    loadRequestedRef.current = isLoadingMore;
  });

  const handleReached = useCallback(
    (info: TInfo) => {
      onReached?.(info);
      if (loadRequestedRef.current) return;
      loadRequestedRef.current = true;
      try {
        history?.loadMore();
      } catch (error) {
        loadRequestedRef.current = false;
        throw error;
      }
    },
    [history, onReached],
  );

  return {
    canLoadMore: hasMore && !isLoadingMore,
    handleReached,
  };
};

type PagingProps<T> = Pick<
  FlatListProps<T>,
  | "onStartReached"
  | "onStartReachedThreshold"
  | "onEndReached"
  | "onEndReachedThreshold"
>;

type StartReached = NonNullable<FlatListProps<unknown>["onStartReached"]>;
type EndReached = NonNullable<FlatListProps<unknown>["onEndReached"]>;

export function getFlatListPagingProps<T>(
  edge: "start",
  history: FlatListHistory | undefined,
  canLoadMore: boolean,
  handleReached: StartReached,
  userProps: PagingProps<T>,
): PagingProps<T>;
export function getFlatListPagingProps<T>(
  edge: "end",
  history: FlatListHistory | undefined,
  canLoadMore: boolean,
  handleReached: EndReached,
  userProps: PagingProps<T>,
): PagingProps<T>;
export function getFlatListPagingProps<T>(
  edge: "start" | "end",
  history: FlatListHistory | undefined,
  canLoadMore: boolean,
  handleReached: StartReached & EndReached,
  userProps: PagingProps<T>,
): PagingProps<T>;
export function getFlatListPagingProps<T>(
  edge: "start" | "end",
  history: FlatListHistory | undefined,
  canLoadMore: boolean,
  handleReached: StartReached | EndReached,
  {
    onStartReached,
    onStartReachedThreshold,
    onEndReached,
    onEndReachedThreshold,
  }: PagingProps<T>,
): PagingProps<T> {
  const startProps = history
    ? {
        ...(canLoadMore
          ? { onStartReached: handleReached as StartReached }
          : onStartReached
            ? { onStartReached }
            : {}),
        onStartReachedThreshold: onStartReachedThreshold ?? 1,
      }
    : {
        ...(onStartReached && { onStartReached }),
        ...(onStartReachedThreshold !== undefined && {
          onStartReachedThreshold,
        }),
      };
  const endProps = history
    ? {
        ...(canLoadMore
          ? { onEndReached: handleReached as EndReached }
          : onEndReached
            ? { onEndReached }
            : {}),
        onEndReachedThreshold: onEndReachedThreshold ?? 1,
      }
    : {
        ...(onEndReached && { onEndReached }),
        ...(onEndReachedThreshold !== undefined && { onEndReachedThreshold }),
      };

  return edge === "start"
    ? {
        ...startProps,
        ...(onEndReached && { onEndReached }),
        ...(onEndReachedThreshold !== undefined && { onEndReachedThreshold }),
      }
    : {
        ...(onStartReached && { onStartReached }),
        ...(onStartReachedThreshold !== undefined && {
          onStartReachedThreshold,
        }),
        ...endProps,
      };
}

export const setForwardedRef = <T>(ref: ForwardedRef<T>, value: T | null) => {
  if (typeof ref === "function") {
    const cleanup: unknown = ref(value);
    if (typeof cleanup === "function") return cleanup as () => void;
  } else if (ref) {
    ref.current = value;
  }
  return undefined;
};

export const useComposedFlatListRef = <T>(
  forwardedRef: ForwardedRef<FlatList<T>>,
) => {
  const flatListRef = useRef<FlatList<T> | null>(null);

  const setFlatListRef = useCallback(
    (node: FlatList<T> | null) => {
      flatListRef.current = node;
      const cleanup = setForwardedRef(forwardedRef, node);
      if (cleanup) {
        return () => {
          flatListRef.current = null;
          cleanup();
        };
      }
      return undefined;
    },
    [forwardedRef],
  );

  return [flatListRef, setFlatListRef] as const;
};

type ScrollProps = Pick<
  FlatListProps<unknown>,
  | "onLayout"
  | "onScroll"
  | "onScrollBeginDrag"
  | "onScrollEndDrag"
  | "onMomentumScrollEnd"
  | "onScrollToTop"
  | "onContentSizeChange"
  | "scrollEventThrottle"
>;

export const useFlatListScrollProps = <T>({
  onLayout,
  onScroll,
  onScrollBeginDrag,
  onScrollEndDrag,
  onMomentumScrollEnd,
  onScrollToTop,
  onContentSizeChange,
  scrollEventThrottle,
  flatListRef,
  hasMessages,
  inverted = false,
  horizontal = false,
  autoScroll = true,
  scrollToBottomOnRunStart = true,
  scrollToBottomOnInitialize = true,
  scrollToBottomOnThreadSwitch = true,
}: ScrollProps & {
  flatListRef: RefObject<FlatList<T> | null>;
  hasMessages: boolean;
  inverted?: boolean | undefined;
  horizontal?: boolean | null | undefined;
  autoScroll?: boolean | undefined;
  scrollToBottomOnRunStart?: boolean | undefined;
  scrollToBottomOnInitialize?: boolean | undefined;
  scrollToBottomOnThreadSwitch?: boolean | undefined;
}) => {
  const aui = useAui();
  const metricsRef = useRef({
    contentHeight: 0,
    viewportHeight: 0,
    scrollY: 0,
  });
  const isAtBottomRef = useRef(true);
  const lastLayoutSizeRef = useRef(0);
  const scrollPhaseRef = useRef<"idle" | "resize" | "drag" | "growth">("idle");
  const lastScrollEventOffsetRef = useRef(0);
  const initializeScrollRequestedRef = useRef(false);
  const contentSizeVersionRef = useRef(0);
  const pendingScrollToBottomRef = useRef<
    | false
    | {
        animated: boolean;
        minimumContentSizeVersion: number;
      }
  >(false);

  const updateIsAtBottom = useCallback(() => {
    const { contentHeight, scrollY, viewportHeight } = metricsRef.current;
    isAtBottomRef.current = inverted
      ? scrollY <= AT_BOTTOM_THRESHOLD
      : contentHeight <= viewportHeight ||
        contentHeight - scrollY - viewportHeight <= AT_BOTTOM_THRESHOLD;
  }, [inverted]);

  // Commanding a scroll records the intended position immediately; the
  // native scroll echo is bridged and throttled, so waiting for it lets a
  // fast stream observe stale metrics and drop out of following.
  const scrollToBottom = useCallback(
    (animated: boolean, resized = false) => {
      const { contentHeight, viewportHeight } = metricsRef.current;
      const offset = inverted ? 0 : Math.max(0, contentHeight - viewportHeight);
      if (resized) {
        // Rounding can leave the target on the same native pixel, with no scroll event.
        scrollPhaseRef.current =
          !inverted &&
          flatListRef.current &&
          Math.abs(offset - lastScrollEventOffsetRef.current) >
            AT_BOTTOM_THRESHOLD
            ? "resize"
            : "idle";
      } else if (scrollPhaseRef.current === "growth") {
        scrollPhaseRef.current = "idle";
      }
      metricsRef.current.scrollY = offset;
      isAtBottomRef.current = true;
      flatListRef.current?.scrollToOffset({ offset, animated });
    },
    [flatListRef, inverted],
  );

  const updateLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const wasAtBottom = isAtBottomRef.current;
      const previousViewportHeight = lastLayoutSizeRef.current;
      const viewportHeight = horizontal
        ? event.nativeEvent.layout.width
        : event.nativeEvent.layout.height;
      lastLayoutSizeRef.current = viewportHeight;
      metricsRef.current.viewportHeight = viewportHeight;
      const resized =
        previousViewportHeight !== 0 &&
        viewportHeight !== previousViewportHeight;
      if (scrollPhaseRef.current === "drag") return;
      updateIsAtBottom();
      const pending = pendingScrollToBottomRef.current;
      if (
        pending &&
        contentSizeVersionRef.current >= pending.minimumContentSizeVersion &&
        viewportHeight > 0
      ) {
        pendingScrollToBottomRef.current = false;
        scrollToBottom(pending.animated, resized);
        return;
      }
      if (!wasAtBottom) return;
      // A keyboard resize can change the viewport without a content-size event.
      if (autoScroll && resized) {
        scrollToBottom(pending ? pending.animated : false, true);
      } else {
        isAtBottomRef.current = true;
      }
    },
    [autoScroll, horizontal, scrollToBottom, updateIsAtBottom],
  );

  const updateScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>, settled = false) => {
      const { contentOffset, contentSize, layoutMeasurement } =
        event.nativeEvent;
      const scrollOffset = horizontal ? contentOffset.x : contentOffset.y;
      const viewportHeight = horizontal
        ? layoutMeasurement.width
        : layoutMeasurement.height;
      const wasPinned = isAtBottomRef.current;
      const viewportChanged =
        metricsRef.current.viewportHeight !== 0 &&
        viewportHeight !== metricsRef.current.viewportHeight;
      const previousHeight = metricsRef.current.contentHeight;
      const previous = lastScrollEventOffsetRef.current;
      lastScrollEventOffsetRef.current = scrollOffset;
      metricsRef.current = {
        contentHeight: horizontal ? contentSize.width : contentSize.height,
        viewportHeight,
        scrollY: scrollOffset,
      };
      updateIsAtBottom();
      if (settled) {
        scrollPhaseRef.current = "idle";
        if (!isAtBottomRef.current) pendingScrollToBottomRef.current = false;
        return;
      }
      if (
        scrollPhaseRef.current === "resize" &&
        (isAtBottomRef.current || scrollOffset > previous)
      ) {
        scrollPhaseRef.current = "idle";
      }
      // A transiently taller viewport can clamp the growth command without another layout event.
      const clamped =
        scrollPhaseRef.current === "growth" && scrollOffset === previous;
      if (scrollPhaseRef.current === "growth") scrollPhaseRef.current = "idle";
      // A scroll can report the new viewport before onLayout issues the bottom command.
      const reflow =
        scrollPhaseRef.current === "resize" ||
        (autoScroll &&
          !inverted &&
          viewportChanged &&
          scrollPhaseRef.current !== "drag");
      // A commanded scroll moves scrollY ahead of its animation, so direction comes from consecutive native events.
      const movedAway =
        !reflow &&
        (inverted ? scrollOffset > previous : scrollOffset < previous);
      if (wasPinned && !movedAway) {
        // A scroll can carry the new content size before onContentSizeChange.
        if (
          autoScroll &&
          !inverted &&
          previousHeight > 0 &&
          !isAtBottomRef.current &&
          !pendingScrollToBottomRef.current &&
          (clamped || metricsRef.current.contentHeight > previousHeight)
        ) {
          scrollToBottom(false);
        }
        isAtBottomRef.current = true;
      }
      if (!isAtBottomRef.current && movedAway)
        pendingScrollToBottomRef.current = false;
    },
    [autoScroll, horizontal, inverted, scrollToBottom, updateIsAtBottom],
  );

  const handleScrollBeginDrag = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollPhaseRef.current = "drag";
      const { contentOffset } = event.nativeEvent;
      lastScrollEventOffsetRef.current = horizontal
        ? contentOffset.x
        : contentOffset.y;
      onScrollBeginDrag?.(event);
    },
    [horizontal, onScrollBeginDrag],
  );

  const handleScrollEndDrag = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      updateScroll(event);
      scrollPhaseRef.current = "idle";
      onScrollEndDrag?.(event);
    },
    [updateScroll, onScrollEndDrag],
  );

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (scrollPhaseRef.current === "resize") updateScroll(event, true);
      onMomentumScrollEnd?.(event);
    },
    [updateScroll, onMomentumScrollEnd],
  );

  const handleScrollToTop = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (scrollPhaseRef.current === "resize") updateScroll(event, true);
      onScrollToTop?.(event);
    },
    [updateScroll, onScrollToTop],
  );

  const updateContentSize = useCallback(
    (width: number, height: number) => {
      const metrics = metricsRef.current;
      const contentHeight = horizontal ? width : height;
      const previousContentHeight = metrics.contentHeight;
      const wasAtBottom = isAtBottomRef.current;
      if (contentHeight > 0) contentSizeVersionRef.current += 1;
      metrics.contentHeight = contentHeight;
      updateIsAtBottom();

      // Initialize and thread-switch requests are repeated after the list has
      // measured so the explicit bottom offset uses real content metrics.
      const pendingScroll = pendingScrollToBottomRef.current;
      if (
        pendingScroll &&
        contentSizeVersionRef.current >=
          pendingScroll.minimumContentSizeVersion &&
        metrics.viewportHeight > 0
      ) {
        pendingScrollToBottomRef.current = false;
        scrollToBottom(pendingScroll.animated);
        return;
      }

      // An inverted list keeps its newest row at offset 0 and slides to a row inserted there through autoscrollToTopThreshold, which a commanded offset would cut short.
      if (inverted || !autoScroll) return;
      if (!wasAtBottom) return;
      if (previousContentHeight === 0) return;
      if (contentHeight <= previousContentHeight) return;

      scrollToBottom(false);
      if (scrollPhaseRef.current === "idle") scrollPhaseRef.current = "growth";
    },
    [autoScroll, horizontal, inverted, scrollToBottom, updateIsAtBottom],
  );

  useEffect(() => {
    if (!scrollToBottomOnInitialize) return;
    if (!hasMessages) {
      initializeScrollRequestedRef.current = false;
      return;
    }
    if (initializeScrollRequestedRef.current) return;

    initializeScrollRequestedRef.current = true;
    pendingScrollToBottomRef.current = {
      animated: false,
      minimumContentSizeVersion: Math.max(1, contentSizeVersionRef.current),
    };
    scrollToBottom(false);
  }, [hasMessages, scrollToBottom, scrollToBottomOnInitialize]);

  useAuiEvent("thread.runStart", () => {
    if (!scrollToBottomOnRunStart) return;
    pendingScrollToBottomRef.current = {
      animated: true,
      minimumContentSizeVersion: contentSizeVersionRef.current + 1,
    };
    scrollToBottom(true);
  });

  useEffect(() => {
    if (!aui.optional.threads) return;
    return aui.on("threads.selectionChanged", () => {
      if (!scrollToBottomOnThreadSwitch) return;
      initializeScrollRequestedRef.current = false;
      lastScrollEventOffsetRef.current = 0;
      scrollPhaseRef.current = "idle";
      pendingScrollToBottomRef.current = {
        animated: false,
        minimumContentSizeVersion: contentSizeVersionRef.current + 1,
      };
      scrollToBottom(false);
    });
  }, [aui, scrollToBottom, scrollToBottomOnThreadSwitch]);

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      updateLayout(event);
      onLayout?.(event);
    },
    [updateLayout, onLayout],
  );
  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      updateScroll(event);
      onScroll?.(event);
    },
    [updateScroll, onScroll],
  );
  const handleContentSizeChange = useCallback(
    (width: number, height: number) => {
      updateContentSize(width, height);
      onContentSizeChange?.(width, height);
    },
    [updateContentSize, onContentSizeChange],
  );

  const scrollTracking =
    autoScroll ||
    scrollToBottomOnInitialize ||
    scrollToBottomOnRunStart ||
    scrollToBottomOnThreadSwitch;

  return scrollTracking
    ? {
        onContentSizeChange: handleContentSizeChange,
        onLayout: handleLayout,
        onScroll: handleScroll,
        onScrollBeginDrag: handleScrollBeginDrag,
        onScrollEndDrag: handleScrollEndDrag,
        onMomentumScrollEnd: handleMomentumScrollEnd,
        onScrollToTop: handleScrollToTop,
        scrollEventThrottle: scrollEventThrottle ?? 16,
      }
    : {
        ...(onContentSizeChange && { onContentSizeChange }),
        ...(onLayout && { onLayout }),
        ...(onScroll && { onScroll }),
        ...(onScrollBeginDrag && { onScrollBeginDrag }),
        ...(onScrollEndDrag && { onScrollEndDrag }),
        ...(onMomentumScrollEnd && { onMomentumScrollEnd }),
        ...(onScrollToTop && { onScrollToTop }),
        ...(scrollEventThrottle !== undefined && { scrollEventThrottle }),
      };
};
