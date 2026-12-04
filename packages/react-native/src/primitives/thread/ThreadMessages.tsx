import { type ReactNode, forwardRef, memo, useCallback } from "react";
import { FlatList, type FlatListProps } from "react-native";
import type { ThreadMessage } from "@assistant-ui/core";
import type { MessageState } from "@assistant-ui/core/store";
import { RenderChildrenWithAccessor, useAuiState } from "@assistant-ui/store";
import {
  MessageByIndexProvider,
  ThreadPrimitiveMessageByIndex,
  type ThreadPrimitiveMessages,
} from "@assistant-ui/core/react";
import {
  type FlatListHistory,
  getFlatListPagingProps,
  useComposedFlatListRef,
  useFlatListAutoScroll,
  useFlatListScrollProps,
  useHistoryLoad,
  useThreadHistory,
} from "./flatListScroll";

export type ThreadMessagesFlatListProps = Omit<
  FlatListProps<ThreadMessage>,
  "data" | "renderItem" | "children"
> &
  ThreadPrimitiveMessages.Props & {
    autoScroll?: boolean | undefined;
    scrollToBottomOnRunStart?: boolean | undefined;
    scrollToBottomOnInitialize?: boolean | undefined;
    scrollToBottomOnThreadSwitch?: boolean | undefined;
    /**
     * Pages older messages in when the list nears its start. Defaults to the
     * runtime's `thread.hasEarlier` / `isLoadingEarlier` / `loadEarlier()`;
     * pass it to drive paging from app state instead.
     */
    history?: FlatListHistory | undefined;
  };

/** @deprecated Use ThreadMessagesFlatListProps instead. */
export type ThreadMessagesProps = ThreadMessagesFlatListProps;

const ThreadMessageByChildren = memo(
  ({
    index,
    children,
  }: {
    index: number;
    children: (value: { message: MessageState }) => ReactNode;
  }) => {
    return (
      <MessageByIndexProvider index={index}>
        <RenderChildrenWithAccessor
          getItemState={(aui) => aui.thread.message({ index }).getState()}
        >
          {(getItem) =>
            children({
              get message() {
                return getItem();
              },
            })
          }
        </RenderChildrenWithAccessor>
      </MessageByIndexProvider>
    );
  },
  (prev, next) => prev.index === next.index && prev.children === next.children,
);
ThreadMessageByChildren.displayName = "ThreadPrimitive.MessageByChildren";

export const ThreadMessagesFlatList = forwardRef<
  FlatList<ThreadMessage>,
  ThreadMessagesFlatListProps
>(
  (
    {
      autoScroll,
      components,
      children,
      onContentSizeChange,
      onLayout,
      onScroll,
      onStartReached,
      onStartReachedThreshold,
      onEndReached,
      onEndReachedThreshold,
      scrollEventThrottle,
      scrollToBottomOnInitialize,
      scrollToBottomOnRunStart,
      scrollToBottomOnThreadSwitch,
      history,
      ...flatListProps
    },
    forwardedRef,
  ) => {
    const messages = useAuiState((s) => s.thread.messages);
    const effectiveHistory = useThreadHistory(history);
    const [flatListRef, setFlatListRef] = useComposedFlatListRef(forwardedRef);
    const {
      handleContentSizeChange: handleAutoScrollContentSizeChange,
      handleLayout: handleAutoScrollLayout,
      handleScroll: handleAutoScrollScroll,
    } = useFlatListAutoScroll({
      flatListRef,
      hasMessages: messages.length > 0,
      horizontal: flatListProps.horizontal,
      autoScroll,
      scrollToBottomOnInitialize,
      scrollToBottomOnRunStart,
      scrollToBottomOnThreadSwitch,
    });

    const renderItem = useCallback(
      ({ index }: { item: ThreadMessage; index: number }) => {
        if (children) {
          return (
            <ThreadMessageByChildren index={index}>
              {children}
            </ThreadMessageByChildren>
          );
        }
        return (
          <ThreadPrimitiveMessageByIndex
            index={index}
            components={components!}
          />
        );
      },
      [components, children],
    );

    const keyExtractor = useCallback((item: ThreadMessage) => item.id, []);

    const scrollProps = useFlatListScrollProps({
      autoScroll,
      scrollToBottomOnInitialize,
      scrollToBottomOnRunStart,
      scrollToBottomOnThreadSwitch,
      onContentSizeChange,
      onLayout,
      onScroll,
      scrollEventThrottle,
      handleAutoScrollContentSizeChange,
      handleAutoScrollLayout,
      handleAutoScrollScroll,
    });

    const { canLoadMore, handleReached } = useHistoryLoad(
      effectiveHistory,
      onStartReached,
    );
    const pagingProps = getFlatListPagingProps(
      "start",
      effectiveHistory,
      canLoadMore,
      handleReached,
      {
        onStartReached,
        onStartReachedThreshold,
        onEndReached,
        onEndReachedThreshold,
      },
    );

    return (
      <FlatList
        ref={setFlatListRef}
        data={messages as unknown as ThreadMessage[]}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
        {...scrollProps}
        {...pagingProps}
        {...flatListProps}
      />
    );
  },
);
ThreadMessagesFlatList.displayName = "ThreadPrimitive.MessagesFlatList";

/** @deprecated Use ThreadPrimitive.MessagesFlatList instead. */
export const ThreadMessages = forwardRef<
  FlatList<ThreadMessage>,
  ThreadMessagesProps
>(
  (
    {
      autoScroll = false,
      scrollToBottomOnInitialize = false,
      scrollToBottomOnRunStart = false,
      scrollToBottomOnThreadSwitch = false,
      ...props
    },
    ref,
  ) => (
    <ThreadMessagesFlatList
      ref={ref}
      autoScroll={autoScroll}
      scrollToBottomOnInitialize={scrollToBottomOnInitialize}
      scrollToBottomOnRunStart={scrollToBottomOnRunStart}
      scrollToBottomOnThreadSwitch={scrollToBottomOnThreadSwitch}
      {...props}
    />
  ),
);
ThreadMessages.displayName = "ThreadPrimitive.Messages";
