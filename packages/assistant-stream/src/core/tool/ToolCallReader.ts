import { promiseWithResolvers } from "../../utils/promiseWithResolvers";
import { getPartialJsonObjectFieldState } from "../../utils/json/parse-partial-json-object";
import {
  advanceJsonDepth,
  type JsonTextDepth,
} from "../../utils/json/json-depth";
import { IncrementalJsonObjectParser } from "../../utils/json/incremental-json-object-parser";
import type {
  ToolCallArgsReader,
  ToolCallReader,
  ToolCallResponseReader,
} from "./tool-types";
import type { DeepPartial, TypeAtPath, TypePath } from "./type-path-utils";
import type { ToolResponse } from "./ToolResponse";
import { asAsyncIterableStream } from "../../utils/AsyncIterableStream";
import type {
  AsyncIterableStream,
  ReadonlyJSONObject,
  ReadonlyJSONValue,
} from "../../utils";

function getField<T>(obj: T, fieldPath: (string | number)[]): unknown {
  let current: unknown = obj;
  for (const key of fieldPath) {
    if (
      current === undefined ||
      current === null ||
      !Object.hasOwn(current, key)
    ) {
      return undefined;
    }
    current = current[key as keyof typeof current];
  }
  return current;
}

interface Handle {
  readonly isDisposed: boolean;
  update(args: unknown): void;
  end(args: unknown): void;
  error(reason: unknown): void;
  dispose(): void;
}

class GetHandle<T, TValue> implements Handle {
  private resolve: (value: TValue) => void;
  private reject: (reason: unknown) => void;
  private disposed = false;
  private fieldPath: (string | number)[];

  get isDisposed() {
    return this.disposed;
  }

  constructor(
    resolve: (value: TValue) => void,
    reject: (reason: unknown) => void,
    fieldPath: (string | number)[],
  ) {
    this.resolve = resolve;
    this.reject = reject;
    this.fieldPath = fieldPath;
  }

  update(args: unknown): void {
    if (this.disposed) return;

    try {
      // Check if the field is complete
      if (
        getPartialJsonObjectFieldState(
          args as Record<string, unknown>,
          this.fieldPath,
        ) === "complete"
      ) {
        const value = getField(args as T, this.fieldPath);
        if (value !== undefined) {
          this.resolve(value as TValue);
          this.dispose();
        }
      }
    } catch (e) {
      this.reject(e);
      this.dispose();
    }
  }

  end(args: unknown): void {
    if (this.disposed) return;

    try {
      const value = getField(args as T, this.fieldPath);
      this.resolve(value as TValue);
    } catch (e) {
      this.reject(e);
    } finally {
      this.dispose();
    }
  }

  error(reason: unknown): void {
    if (this.disposed) return;

    this.reject(reason);
    this.dispose();
  }

  dispose(): void {
    this.disposed = true;
  }
}

export class ToolCallArgsReaderImpl<
  T extends ReadonlyJSONObject,
> implements ToolCallArgsReader<T> {
  private argTextDeltas: ReadableStream<string>;
  private handles: Set<Handle> = new Set();
  private accumulatedText = "";
  private parser: IncrementalJsonObjectParser | undefined;
  private args: unknown = undefined;
  private finished = false;
  private failure: { reason: unknown } | undefined = undefined;

  constructor(argTextDeltas: ReadableStream<string>) {
    this.argTextDeltas = argTextDeltas;
    this.processStream();
  }

  private async processStream(): Promise<void> {
    try {
      const reader = this.argTextDeltas.getReader();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        this.accumulatedText += value;
        if (this.handles.size === 0) continue;

        if (this.parseCurrentArgs(value)) this.updateHandles();
      }
    } catch (error) {
      this.failure = { reason: error };
    } finally {
      this.finished = true;
      if (!this.failure && this.handles.size > 0 && this.parseCurrentArgs()) {
        this.updateHandles();
      }
      for (const handle of this.handles) {
        this.settleHandle(handle);
      }
      this.handles.clear();
    }
  }

  private settleHandle(handle: Handle): void {
    if (this.failure) {
      handle.error(this.failure.reason);
    } else {
      handle.end(this.args);
    }
  }

  private parseCurrentArgs(delta?: string): boolean {
    const previousArgs = this.args;
    let parser = this.parser;
    if (parser?.currentTextLength !== this.accumulatedText.length) {
      parser =
        parser !== undefined &&
        delta !== undefined &&
        parser.currentTextLength + delta.length === this.accumulatedText.length
          ? parser.append(delta)
          : IncrementalJsonObjectParser.from(
              this.accumulatedText,
              this.args as ReadonlyJSONObject | undefined,
            );
      this.parser = parser;
    }

    // Nothing follows a finished stream, so values the snapshot budget held
    // back are published now.
    this.args = this.finished ? parser.finalArgs : parser.currentArgs;
    return this.args !== previousArgs;
  }

  private updateHandles(): void {
    for (const handle of this.handles) {
      handle.update(this.args);
      if (handle.isDisposed) this.handles.delete(handle);
    }
  }

  private activateHandle(handle: Handle): void {
    this.parseCurrentArgs();
    handle.update(this.args);
    if (handle.isDisposed) return;

    if (this.finished) {
      this.settleHandle(handle);
      return;
    }

    this.handles.add(handle);
  }

  get<PathT extends TypePath<T>>(
    ...fieldPath: PathT
  ): Promise<TypeAtPath<T, PathT>> {
    return new Promise<TypeAtPath<T, PathT>>((resolve, reject) => {
      const handle = new GetHandle<T, TypeAtPath<T, PathT>>(
        resolve,
        reject,
        fieldPath,
      );
      this.activateHandle(handle);
    });
  }

  private streamField<Stream extends AsyncIterableStream<unknown>>(
    path: (string | number)[],
    emit: (
      value: unknown,
      controller: ReadableStreamDefaultController<unknown>,
      args: Record<string, unknown>,
    ) => boolean,
  ) {
    let handle: Handle;
    const stream = new ReadableStream<unknown>({
      start: (controller) => {
        let disposed = false;
        handle = {
          get isDisposed() {
            return disposed;
          },
          update(args) {
            if (disposed) return;
            try {
              const fields = args as Record<string, unknown>;
              if (!emit(getField(fields, path), controller, fields)) return;
              if (getPartialJsonObjectFieldState(fields, path) === "complete") {
                this.end(args);
              }
            } catch (error) {
              this.error(error);
            }
          },
          end() {
            if (disposed) return;
            disposed = true;
            controller.close();
          },
          error(reason) {
            if (disposed) return;
            disposed = true;
            controller.error(reason);
          },
          dispose() {
            disposed = true;
          },
        };
        this.activateHandle(handle);
      },
      cancel: () => {
        handle.dispose();
        this.handles.delete(handle);
      },
    });
    return asAsyncIterableStream(stream) as Stream;
  }

  streamValues<PathT extends TypePath<T>>(
    ...fieldPath: PathT
  ): AsyncIterableStream<DeepPartial<TypeAtPath<T, PathT>>> {
    return this.streamField(fieldPath, (value, controller) => {
      if (value !== undefined) controller.enqueue(value);
      return true;
    });
  }

  streamText<PathT extends TypePath<T>>(
    ...fieldPath: PathT
  ): TypeAtPath<T, PathT> extends string & (infer U)
    ? AsyncIterableStream<U>
    : never {
    let lastValue: string | undefined;
    return this.streamField(fieldPath, (value, controller) => {
      if (typeof value === "string" && value !== lastValue) {
        controller.enqueue(value.substring(lastValue?.length ?? 0));
        lastValue = value;
      }
      return true;
    });
  }

  forEach<PathT extends TypePath<T>>(
    ...fieldPath: PathT
  ): NonNullable<TypeAtPath<T, PathT>> extends Array<infer U>
    ? AsyncIterableStream<U>
    : never {
    let nextIndex = 0;
    return this.streamField(fieldPath, (array, controller, args) => {
      if (!Array.isArray(array)) return false;
      // The parser's single partial path can only leave the trailing array element incomplete.
      for (; nextIndex < array.length; nextIndex++) {
        if (
          getPartialJsonObjectFieldState(args, [...fieldPath, nextIndex]) !==
          "complete"
        )
          break;
        controller.enqueue(array[nextIndex]);
      }
      return true;
    });
  }
}

export class ToolCallResponseReaderImpl<
  TResult extends ReadonlyJSONValue,
> implements ToolCallResponseReader<TResult> {
  private readonly promise: Promise<ToolResponse<TResult>>;

  constructor(promise: Promise<ToolResponse<TResult>>) {
    this.promise = promise;
  }

  public get() {
    return this.promise;
  }
}

export class ToolCallReaderImpl<
  TArgs extends ReadonlyJSONObject,
  TResult extends ReadonlyJSONValue,
> implements ToolCallReader<TArgs, TResult> {
  public readonly args: ToolCallArgsReaderImpl<TArgs>;
  public readonly response: ToolCallResponseReaderImpl<TResult>;
  private readonly writable: WritableStream<string>;
  public readonly resolve: (value: ToolResponse<TResult>) => void;

  private argsText = "";
  private argsFailure: { reason: unknown } | undefined;

  // Surface the failure at execution so one bad call cannot end a shared tool stream.
  getArgsText(): string {
    if (this.argsFailure) throw this.argsFailure.reason;
    return this.argsText;
  }

  constructor() {
    let depth: JsonTextDepth | undefined;
    const stream = new TransformStream<string, string>({
      transform(text, controller) {
        depth = advanceJsonDepth(text, depth);
        controller.enqueue(text);
      },
    });
    this.writable = stream.writable;
    this.args = new ToolCallArgsReaderImpl<TArgs>(stream.readable);

    const { promise, resolve } = promiseWithResolvers<ToolResponse<TResult>>();
    this.resolve = resolve;
    this.response = new ToolCallResponseReaderImpl<TResult>(promise);
  }

  async appendArgsTextDelta(text: string): Promise<void> {
    if (this.argsFailure) return;
    const writer = this.writable.getWriter();
    try {
      await writer.write(text);
      this.argsText += text;
    } catch (reason) {
      this.argsFailure = { reason };
    } finally {
      writer.releaseLock();
    }
  }

  async finishArgsText(): Promise<void> {
    if (this.argsFailure) return;
    const writer = this.writable.getWriter();
    try {
      await writer.close();
    } catch (err) {
      console.warn(err);
    } finally {
      writer.releaseLock();
    }
  }

  hasResponse = false;

  setResponse(value: ToolResponse<TResult>): void {
    this.hasResponse = true;
    this.resolve(value);
  }

  result = {
    get: async () => {
      const response = await this.response.get();
      return response.result;
    },
  };
}
