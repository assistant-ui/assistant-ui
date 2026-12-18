import type { ReadonlyJSONObject } from "assistant-stream/utils";

// Each object and array nested in one tool call's arguments has a short id,
// looked up by its parent's id plus its own key or index. Identifying a value
// costs the same whatever keys sit above it, whereas a path written out from
// the root would carry one long key into every value underneath.
const nestedIdsByKeyOrder = new WeakMap<
  Map<string, string[]>,
  Map<string, string>
>();

const getNestedId = (
  keyOrderById: Map<string, string[]>,
  parentId: string,
  segment: string,
): string => {
  let nestedIds = nestedIdsByKeyOrder.get(keyOrderById);
  if (!nestedIds) {
    nestedIds = new Map();
    nestedIdsByKeyOrder.set(keyOrderById, nestedIds);
  }
  const path = `${parentId}${segment}`;
  let id = nestedIds.get(path);
  if (id === undefined) {
    id = `$${nestedIds.size}`;
    nestedIds.set(path, id);
  }
  return id;
};

const stabilizeNestedToolArgsValue = (
  value: unknown,
  parentId: string,
  segment: string,
  keyOrderById: Map<string, string[]>,
): unknown => {
  if (!value || typeof value !== "object") return value;
  return stabilizeToolArgsValue(
    value,
    getNestedId(keyOrderById, parentId, segment),
    keyOrderById,
  );
};

const stabilizeToolArgsValue = (
  value: unknown,
  id: string,
  keyOrderById: Map<string, string[]>,
): unknown => {
  if (Array.isArray(value)) {
    return value.map((item, idx) =>
      stabilizeNestedToolArgsValue(item, id, `[${idx}]`, keyOrderById),
    );
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const currentKeys = Object.keys(record);
    const previousOrder = keyOrderById.get(id) ?? [];
    const previousOrderSet = new Set(previousOrder);
    const nextOrder = [
      ...previousOrder.filter((key) => Object.hasOwn(record, key)),
      ...currentKeys.filter((key) => !previousOrderSet.has(key)),
    ];
    keyOrderById.set(id, nextOrder);

    return Object.fromEntries(
      nextOrder.map((key) => [
        key,
        stabilizeNestedToolArgsValue(
          record[key],
          id,
          `.${JSON.stringify(key)}`,
          keyOrderById,
        ),
      ]),
    );
  }

  return value;
};

const getToolArgsKeyOrder = (
  keyOrderCache: Map<string, Map<string, string[]>> | undefined,
  cacheKey: string,
): Map<string, string[]> => {
  const keyOrderById = keyOrderCache?.get(cacheKey) ?? new Map();
  keyOrderCache?.set(cacheKey, keyOrderById);
  return keyOrderById;
};

export const trackToolArgsKeyOrder = (
  keyOrderCache: Map<string, Map<string, string[]>> | undefined,
  cacheKey: string,
  args: ReadonlyJSONObject,
) => {
  const keyOrderById = getToolArgsKeyOrder(keyOrderCache, cacheKey);
  stabilizeToolArgsValue(args, "$", keyOrderById);
};

export const stableStringifyToolArgs = (
  keyOrderCache: Map<string, Map<string, string[]>> | undefined,
  cacheKey: string,
  args: ReadonlyJSONObject,
): string => {
  const keyOrderById = getToolArgsKeyOrder(keyOrderCache, cacheKey);
  const stableArgs = stabilizeToolArgsValue(
    args,
    "$",
    keyOrderById,
  ) as ReadonlyJSONObject;
  return JSON.stringify(stableArgs);
};
