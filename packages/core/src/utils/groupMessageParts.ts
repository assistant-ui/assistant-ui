export type MessagePartRange =
  | { type: "single"; index: number }
  | {
      type: "toolGroup";
      startIndex: number;
      endIndex: number;
      idKey?: string | undefined;
    }
  | {
      type: "reasoningGroup";
      startIndex: number;
      endIndex: number;
      idKey?: string | undefined;
    }
  | {
      type: "chainOfThoughtGroup";
      startIndex: number;
      endIndex: number;
      idKey?: string | undefined;
    };

/**
 * Creates a group state manager for a specific part type.
 * Returns functions to start, end, and finalize groups.
 */
const createGroupState = <
  T extends "toolGroup" | "reasoningGroup" | "chainOfThoughtGroup",
>(
  groupType: T,
) => {
  let start = -1;

  return {
    startGroup: (index: number) => {
      if (start === -1) {
        start = index;
      }
    },
    endGroup: (endIndex: number, ranges: MessagePartRange[]) => {
      if (start !== -1) {
        ranges.push({
          type: groupType,
          startIndex: start,
          endIndex,
        } as MessagePartRange);
        start = -1;
      }
    },
    finalize: (endIndex: number, ranges: MessagePartRange[]) => {
      if (start !== -1) {
        ranges.push({
          type: groupType,
          startIndex: start,
          endIndex,
        } as MessagePartRange);
      }
    },
  };
};

/**
 * Groups consecutive tool-call and reasoning message parts into ranges.
 * Always groups tool calls and reasoning parts, even if there's only one.
 * When useChainOfThought is true, groups tool-call and reasoning parts together.
 */
export const groupMessageParts = (
  messageTypes: readonly string[],
  useChainOfThought: boolean,
  partIds?: readonly (string | undefined)[],
): MessagePartRange[] => {
  const ranges: MessagePartRange[] = [];

  if (useChainOfThought) {
    const chainOfThoughtGroup = createGroupState("chainOfThoughtGroup");

    for (let i = 0; i < messageTypes.length; i++) {
      const type = messageTypes[i];

      if (type === "tool-call" || type === "reasoning") {
        chainOfThoughtGroup.startGroup(i);
      } else {
        chainOfThoughtGroup.endGroup(i - 1, ranges);
        ranges.push({ type: "single", index: i });
      }
    }

    chainOfThoughtGroup.finalize(messageTypes.length - 1, ranges);
  } else {
    const toolGroup = createGroupState("toolGroup");
    const reasoningGroup = createGroupState("reasoningGroup");

    for (let i = 0; i < messageTypes.length; i++) {
      const type = messageTypes[i];

      if (type === "tool-call") {
        reasoningGroup.endGroup(i - 1, ranges);
        toolGroup.startGroup(i);
      } else if (type === "reasoning") {
        toolGroup.endGroup(i - 1, ranges);
        reasoningGroup.startGroup(i);
      } else {
        toolGroup.endGroup(i - 1, ranges);
        reasoningGroup.endGroup(i - 1, ranges);
        ranges.push({ type: "single", index: i });
      }
    }

    toolGroup.finalize(messageTypes.length - 1, ranges);
    reasoningGroup.finalize(messageTypes.length - 1, ranges);
  }

  if (partIds) {
    const claimed = new Set<string>();
    for (const range of ranges) {
      if (range.type === "single") continue;
      const id = partIds[range.startIndex];
      if (id?.includes(":") && !claimed.has(id)) {
        claimed.add(id);
        range.idKey = `id:${id}`;
      }
    }
  }

  return ranges;
};

export type GroupNode = GroupNodeGroup | GroupNodePart;

export interface GroupNodeGroup {
  readonly type: "group";
  /** Current-level group key (last segment of the path). */
  readonly key: string;
  /** Structural React key: sibling-index path, e.g. `"0.1.0"`. */
  readonly nodeKey: string;
  /**
   * Identity key (`"id:<type>:<partId>"`) from the group's first part; undefined when absent or already claimed by an earlier sibling.
   * When the first part has no identity, the group can retain an available identity from its first previously grouped identified member under the same ancestor keys.
   */
  readonly idKey: string | undefined;
  /** Indices of parts in this subtree, in order. */
  readonly indices: readonly number[];
  readonly children: readonly GroupNode[];
}

export interface GroupNodePart {
  readonly type: "part";
  /** Index of the part in the message. */
  readonly index: number;
  /** Structural React key: sibling-index path within parent. */
  readonly nodeKey: string;
  /**
   * Identity key (`"id:<partId>"`); undefined when absent or already
   * claimed by an earlier sibling.
   */
  readonly idKey: string | undefined;
}

interface BuildFrame {
  key: string;
  nodeKey: string;
  indices: number[];
  children: GroupNode[];
  nextChildIdx: number;
  claimedPartIds: Set<string>;
  claimedGroupIds: Set<string>;
}

const makeChildNodeKey = (parent: BuildFrame): string => {
  const idx = parent.nextChildIdx++;
  return parent.nodeKey === "" ? String(idx) : `${parent.nodeKey}.${idx}`;
};

const claimIdKey = (
  claimed: Set<string>,
  id: string | undefined,
): string | undefined => {
  if (id === undefined || claimed.has(id)) return undefined;
  claimed.add(id);
  return `id:${id}`;
};

const memberSlot = (
  ancestorKeys: readonly string[],
  groupName: string,
  partId: string,
): string => JSON.stringify([ancestorKeys, groupName, partId]);

/**
 * Each identified group member's identity key or structural sibling path, by ancestor keys, group name, and member key, for the next {@link buildGroupTree} call's `previousIdKeys`.
 */
export const groupIdKeysByMember = (
  tree: readonly GroupNode[],
  partIds: readonly (string | undefined)[],
): ReadonlyMap<string, string> => {
  const keys = new Map<string, string>();
  const visit = (
    nodes: readonly GroupNode[],
    ancestorKeys: readonly string[],
  ) => {
    for (const node of nodes) {
      if (node.type !== "group") continue;
      const groupKey = node.idKey?.slice("id:".length) ?? node.nodeKey;
      for (const index of node.indices) {
        const id = partIds[index];
        if (id?.includes(":"))
          keys.set(memberSlot(ancestorKeys, node.key, id), groupKey);
      }
      visit(node.children, [
        ...ancestorKeys,
        node.key,
        node.idKey ?? node.nodeKey,
      ]);
    }
  };
  visit(tree, []);
  return keys;
};

/**
 * Build the group tree from an array of normalized group paths.
 * `paths[i]` is the path for part `i`. The output tree contains one
 * `part` node per part and one `group` node per coalesced run.
 * `previousIdKeys` (from {@link groupIdKeysByMember}) lets a group whose
 * first part has no identity, such as reasoning inserted ahead of its tool
 * calls, keep the key it had.
 */
export const buildGroupTree = (
  paths: readonly (readonly string[])[],
  partIds?: readonly (string | undefined)[],
  previousIdKeys?: ReadonlyMap<string, string>,
): readonly GroupNode[] => {
  const root: BuildFrame = {
    key: "",
    nodeKey: "",
    indices: [],
    children: [],
    nextChildIdx: 0,
    claimedPartIds: new Set(),
    claimedGroupIds: new Set(),
  };
  const stack: BuildFrame[] = [root];
  const inheritIdKeys = (
    nodes: readonly GroupNode[],
    ancestorKeys: readonly string[],
  ): readonly GroupNode[] => {
    if (!previousIdKeys) return nodes;
    const claimed = new Set(
      nodes.flatMap((node) =>
        node.type === "group" && node.idKey
          ? [JSON.stringify([node.key, node.idKey.slice("id:".length)])]
          : [],
      ),
    );
    return nodes.map((node) => {
      if (node.type !== "group") return node;
      let previous: string | undefined;
      for (const index of node.indices) {
        const id = partIds?.[index];
        previous =
          id === undefined
            ? undefined
            : previousIdKeys.get(memberSlot(ancestorKeys, node.key, id));
        if (previous !== undefined) break;
      }
      let idKey = node.idKey;
      if (
        !partIds?.[node.indices[0]!]?.includes(":") &&
        previous?.includes(":")
      ) {
        const claim = JSON.stringify([node.key, previous]);
        idKey = claimed.has(claim) ? undefined : `id:${previous}`;
        claimed.add(claim);
      }
      return {
        ...node,
        idKey,
        children: inheritIdKeys(node.children, [
          ...ancestorKeys,
          node.key,
          idKey ?? node.nodeKey,
        ]),
      };
    });
  };

  const closeTop = (): void => {
    const closing = stack.pop()!;
    const parent = stack[stack.length - 1]!;
    const id = partIds?.[closing.indices[0]!];
    parent.children.push({
      type: "group",
      key: closing.key,
      nodeKey: closing.nodeKey,
      idKey: claimIdKey(
        parent.claimedGroupIds,
        id?.includes(":") ? id : undefined,
      ),
      indices: closing.indices,
      children: closing.children,
    });
  };

  for (let i = 0; i < paths.length; i++) {
    const path = paths[i]!;

    // Find the longest prefix shared between currently-open groups
    // (excluding root) and this part's path.
    let common = 0;
    while (
      common < stack.length - 1 &&
      common < path.length &&
      stack[common + 1]!.key === path[common]
    ) {
      common++;
    }

    // Close groups not on this path.
    while (stack.length - 1 > common) {
      closeTop();
    }

    // Open new groups down to the part's depth.
    while (stack.length - 1 < path.length) {
      const parent = stack[stack.length - 1]!;
      stack.push({
        key: path[stack.length - 1]!,
        nodeKey: makeChildNodeKey(parent),
        indices: [],
        children: [],
        nextChildIdx: 0,
        claimedPartIds: new Set(),
        claimedGroupIds: new Set(),
      });
    }

    // Push this part as a leaf in the deepest open group (or root).
    const top = stack[stack.length - 1]!;
    top.children.push({
      type: "part",
      index: i,
      nodeKey: makeChildNodeKey(top),
      idKey: claimIdKey(top.claimedPartIds, partIds?.[i]),
    });

    // Record the part index in every open ancestor group.
    for (let s = 1; s < stack.length; s++) {
      stack[s]!.indices.push(i);
    }
  }

  // Close any still-open groups.
  while (stack.length > 1) {
    closeTop();
  }

  return inheritIdKeys(root.children, []);
};
