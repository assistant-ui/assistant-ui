import { decodeAbsolutePointer } from "./pointer";
import {
  A2UI_SURFACE_ID,
  type A2uiOperationResult,
  type A2uiState,
  type A2uiSurfaceState,
  type A2uiVersion,
} from "./types";

const OPERATION_KEYS = new Set([
  "createSurface",
  "updateComponents",
  "updateDataModel",
  "deleteSurface",
]);
// This defensive ceiling is well above the renderer's displayed-item limit.
export const MAX_AUTO_VIVIFY_ARRAY_INDEX = 10_000;
// Empty slots left by pointer writes are summed per surface and held to the same ceiling.
const vivifiedSlots = new WeakMap<A2uiSurfaceState, number>();
const INVALID_POINTER = Symbol("invalidPointer");
const DELETE_VALUE = Symbol("deleteValue");

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isVersion = (value: unknown): value is A2uiVersion =>
  value === "v0.9" || value === "v0.9.1" || value === "v1.0";

const versionOf = (value: unknown): A2uiVersion | undefined =>
  value === "1.0" ? "v1.0" : isVersion(value) ? value : undefined;

const surfaceIdOf = (payload: Record<string, unknown>): string | undefined => {
  const surfaceId = payload["surfaceId"];
  return typeof surfaceId === "string" && surfaceId.length > 0
    ? surfaceId
    : undefined;
};

const catalogIdOf = (payload: Record<string, unknown>): string | undefined => {
  if (typeof payload["catalogId"] === "string") {
    return payload["catalogId"];
  }
  const surfaceProperties = payload["surfaceProperties"];
  return isRecord(surfaceProperties) &&
    typeof surfaceProperties["catalogId"] === "string"
    ? surfaceProperties["catalogId"]
    : undefined;
};

const withSurfaceId = (
  surface: A2uiSurfaceState,
  surfaceId: string,
): A2uiSurfaceState => {
  Object.defineProperty(surface, A2UI_SURFACE_ID, {
    value: surfaceId,
    enumerable: false,
  });
  return surface;
};

const getSurfaceId = (surface: A2uiSurfaceState): string | undefined =>
  (surface as A2uiSurfaceState & { [A2UI_SURFACE_ID]?: string })[
    A2UI_SURFACE_ID
  ];

const cloneSurface = (
  surface: A2uiSurfaceState,
  surfaceId: string,
): A2uiSurfaceState => {
  const clone = withSurfaceId(
    {
      ...(surface.catalogId !== undefined
        ? { catalogId: surface.catalogId }
        : {}),
      components: new Map(surface.components),
      dataModel: surface.dataModel,
    },
    getSurfaceId(surface) ?? surfaceId,
  );
  vivifiedSlots.set(clone, vivifiedSlots.get(surface) ?? 0);
  return clone;
};

const upsertComponents = (
  surface: A2uiSurfaceState,
  components: unknown,
  warnings: string[],
  operationIndex: number,
): void => {
  if (!Array.isArray(components)) {
    warnings.push(
      `Operation at index ${operationIndex} has malformed components.`,
    );
    return;
  }

  for (
    let componentIndex = 0;
    componentIndex < components.length;
    componentIndex++
  ) {
    const component = components[componentIndex];
    if (
      !isRecord(component) ||
      typeof component["id"] !== "string" ||
      component["id"].length === 0 ||
      typeof component["component"] !== "string" ||
      component["component"].length === 0
    ) {
      warnings.push(
        `Component at index ${componentIndex} in operation ${operationIndex} is malformed.`,
      );
      continue;
    }
    surface.components.set(component["id"], { ...component });
  }
};

const isArrayIndex = (segment: string): boolean =>
  segment === "0" || /^[1-9]\d*$/.test(segment);

// `owned` holds only containers the current batch allocated itself. No caller
// can reach them yet, so a later write of that batch edits them directly.
const writable = <T extends object>(
  container: T,
  owned: WeakSet<object> | undefined,
): T => {
  if (owned?.has(container)) return container;
  const copy = (
    Array.isArray(container) ? container.slice() : { ...container }
  ) as T;
  owned?.add(copy);
  return copy;
};

// Assigning through a `__proto__` key would swap the prototype, not store data.
const setOwn = (
  record: Record<string, unknown>,
  key: string,
  value: unknown,
): Record<string, unknown> =>
  Object.defineProperty(record, key, {
    value,
    enumerable: true,
    configurable: true,
    writable: true,
  });

export const setAtPointer = (
  model: unknown,
  path: string,
  value: unknown,
  nullDeletes: boolean,
  owned?: WeakSet<object>,
  vivified = 0,
): {
  readonly ok: boolean;
  readonly value: unknown;
  readonly vivified: number;
} => {
  const segments = decodeAbsolutePointer(path);
  if (!segments) return { ok: false, value: model, vivified };
  if (segments.length === 0) {
    return {
      ok: true,
      value: value === DELETE_VALUE ? undefined : value,
      vivified: 0,
    };
  }

  const remove = (current: unknown, index: number): unknown => {
    const segment = segments[index]!;
    const isLast = index === segments.length - 1;

    if (Array.isArray(current)) {
      if (segment !== "-" && !isArrayIndex(segment)) return current;
      const targetIndex = segment === "-" ? current.length : Number(segment);
      if (isLast) {
        if (
          segment === "-" ||
          !Object.prototype.hasOwnProperty.call(current, targetIndex)
        ) {
          return current;
        }
        const clone = writable(current, owned);
        // Preserve indices referenced by other JSON Pointers.
        delete clone[targetIndex];
        return clone;
      }
      const child = current[targetIndex];
      if (!Array.isArray(child) && !isRecord(child)) return current;
      const next = remove(child, index + 1);
      if (next === child) return current;
      const clone = writable(current, owned);
      clone[targetIndex] = next;
      return clone;
    }

    if (!isRecord(current)) return current;
    if (!Object.prototype.hasOwnProperty.call(current, segment)) return current;
    if (isLast) {
      const clone = writable(current, owned);
      delete clone[segment];
      return clone;
    }
    const child = current[segment];
    if (!Array.isArray(child) && !isRecord(child)) return current;
    const next = remove(child, index + 1);
    if (next === child) return current;
    return setOwn(writable(current, owned), segment, next);
  };

  if (value === DELETE_VALUE || (nullDeletes && value === null)) {
    return { ok: true, value: remove(model, 0), vivified };
  }

  let slots = vivified;
  const nextContainer = (
    child: unknown,
    nextSegment: string | undefined,
  ): unknown =>
    child ?? (isArrayIndex(nextSegment ?? "") || nextSegment === "-" ? [] : {});
  const update = (current: unknown, index: number): unknown => {
    const segment = segments[index]!;
    const isLast = index === segments.length - 1;

    if (Array.isArray(current)) {
      if (segment !== "-" && !isArrayIndex(segment)) return current;
      const targetIndex = segment === "-" ? current.length : Number(segment);
      if (segment !== "-" && targetIndex >= current.length) {
        slots += targetIndex - current.length;
        if (
          targetIndex > MAX_AUTO_VIVIFY_ARRAY_INDEX ||
          slots > MAX_AUTO_VIVIFY_ARRAY_INDEX
        ) {
          return INVALID_POINTER;
        }
      }
      const next = isLast
        ? value
        : update(
            nextContainer(current[targetIndex], segments[index + 1]),
            index + 1,
          );
      if (next === INVALID_POINTER) return INVALID_POINTER;
      const clone = writable(current, owned);
      clone[targetIndex] = next;
      return clone;
    }

    const record: Record<string, unknown> = isRecord(current) ? current : {};
    const child = Object.hasOwn(record, segment) ? record[segment] : undefined;
    const next = isLast
      ? value
      : update(nextContainer(child, segments[index + 1]), index + 1);
    if (next === INVALID_POINTER) return INVALID_POINTER;
    return setOwn(writable(record, owned), segment, next);
  };

  const result = update(model, 0);
  return result === INVALID_POINTER
    ? { ok: false, value: model, vivified }
    : { ok: true, value: result, vivified: slots };
};

const dataModelValue = (
  payload: Record<string, unknown>,
): { readonly found: boolean; readonly value: unknown } => {
  for (const key of ["contents", "value", "data"] as const) {
    if (payload[key] !== undefined) {
      return { found: true, value: payload[key] };
    }
  }
  return { found: false, value: undefined };
};

export function applyA2uiOperations(
  state: A2uiState,
  operations: unknown,
): A2uiOperationResult {
  const nextState = new Map(state);
  const warnings: string[] = [];
  const owned = new WeakSet<object>();

  if (!Array.isArray(operations)) {
    return {
      state: nextState,
      warnings: ["A2UI operations must be an array."],
    };
  }

  for (let index = 0; index < operations.length; index++) {
    try {
      const entry = operations[index];
      if (!isRecord(entry)) {
        warnings.push(`Operation at index ${index} is malformed.`);
        continue;
      }

      const version = versionOf(entry["version"]);
      if (version === undefined) {
        warnings.push(
          `Operation at index ${index} has an unsupported version.`,
        );
        continue;
      }

      const operationKeys = Object.keys(entry).filter(
        (key) => key !== "version",
      );
      if (operationKeys.length !== 1) {
        warnings.push(
          `Operation at index ${index} must contain exactly one operation key.`,
        );
        continue;
      }

      const operationKey = operationKeys[0]!;
      if (!OPERATION_KEYS.has(operationKey)) {
        warnings.push(
          `Unknown A2UI operation "${operationKey}" at index ${index}.`,
        );
        continue;
      }

      const payload = entry[operationKey];
      if (!isRecord(payload)) {
        warnings.push(`Operation at index ${index} has a malformed payload.`);
        continue;
      }

      const surfaceId = surfaceIdOf(payload);
      if (!surfaceId) {
        warnings.push(`Operation at index ${index} has no valid surfaceId.`);
        continue;
      }

      if (operationKey === "createSurface") {
        const catalogId = catalogIdOf(payload);
        const surface = withSurfaceId(
          {
            ...(catalogId !== undefined ? { catalogId } : {}),
            components: new Map(),
            dataModel:
              version === "v1.0" && payload["dataModel"] !== undefined
                ? payload["dataModel"]
                : undefined,
          },
          surfaceId,
        );
        if (version === "v1.0" && payload["components"] !== undefined) {
          upsertComponents(surface, payload["components"], warnings, index);
        }
        owned.add(surface);
        nextState.set(surfaceId, surface);
        continue;
      }

      if (operationKey === "deleteSurface") {
        nextState.delete(surfaceId);
        continue;
      }

      const currentSurface = nextState.get(surfaceId);
      if (!currentSurface) {
        warnings.push(
          `Operation at index ${index} references missing surface "${surfaceId}".`,
        );
        continue;
      }
      const surface = owned.has(currentSurface)
        ? currentSurface
        : cloneSurface(currentSurface, surfaceId);
      owned.add(surface);

      if (operationKey === "updateComponents") {
        upsertComponents(surface, payload["components"], warnings, index);
        nextState.set(surfaceId, surface);
        continue;
      }

      const update = dataModelValue(payload);
      if (!update.found && version === "v1.0") {
        warnings.push(`Operation at index ${index} has no data model value.`);
        continue;
      }
      // A null path means the root for a write, but must not clear it.
      const path =
        payload["path"] === undefined ||
        (payload["path"] === null && update.found)
          ? "/"
          : payload["path"];
      if (typeof path !== "string") {
        warnings.push(
          `Operation at index ${index} has a malformed data model path.`,
        );
        continue;
      }
      const result = setAtPointer(
        surface.dataModel,
        path,
        update.found ? update.value : DELETE_VALUE,
        version === "v1.0",
        owned,
        vivifiedSlots.get(surface),
      );
      if (!result.ok) {
        warnings.push(
          `Operation at index ${index} has an invalid JSON Pointer path.`,
        );
        continue;
      }
      surface.dataModel = result.value;
      vivifiedSlots.set(surface, result.vivified);
      nextState.set(surfaceId, surface);
    } catch {
      warnings.push(`Operation at index ${index} is malformed.`);
    }
  }

  return { state: nextState, warnings };
}
