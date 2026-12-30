"use client";

import { type ModelContext, tool } from "@assistant-ui/core";
import type {} from "@assistant-ui/core/store";
import { type ToolCallMessagePartComponent } from "@assistant-ui/core/react";
import { useAui } from "@assistant-ui/store";
import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  type Control,
  type Field,
  type FieldPath,
  type FieldValues,
  type Path,
  type PathValue,
  type UseFormProps,
  type UseFormReturn,
  get,
  useForm,
} from "react-hook-form";
import type { z } from "zod";
import { formTools } from "./formTools";

type PendingAssistantSubmit = {
  dispatching: boolean;
  event: unknown;
  handlerInvoked: boolean;
  unmounted: boolean;
  outcome: boolean | undefined;
  resolve: (outcome: boolean) => void;
  reject: (error: unknown) => void;
};

type ToolExecutionContext = Parameters<
  NonNullable<NonNullable<ModelContext["tools"]>[string]["execute"]>
>[1];

/** `items[0].name` and `items.0.name` name the same react-hook-form field. */
const toFieldPath = (name: string) => name.replace(/\[(\d+)\]/g, ".$1");

const getFieldReference = (field: Field | undefined): unknown =>
  Array.isArray(field?._f?.refs) ? field._f.refs[0] : field?._f?.ref;

/** Searches the whole page, because a `Controller` field stores a methods-only proxy instead of the element. */
const getElementsByFieldName = (name: string): HTMLElement[] =>
  typeof document === "undefined" ? [] : [...document.getElementsByName(name)];

const VALIDITY_PROBE = "assistant-ui:useAssistantForm";

/**
 * The proxy a `Controller` field stores still forwards `setCustomValidity` to
 * its element, so a message set for an instant tells that element apart from
 * every other one on the page, also when it has no `name` or shares it. An
 * element the page query cannot reach loses a message it already had.
 */
const findControlledElement = (field: Field): HTMLElement | null => {
  const proxy = field._f.ref as Partial<HTMLInputElement>;
  if (typeof proxy.setCustomValidity !== "function") return null;
  const candidates = [
    ...document.querySelectorAll<HTMLInputElement>(
      "input, select, textarea, button",
    ),
  ];
  const messages = candidates.map(({ validity, validationMessage }) =>
    validity.customError ? validationMessage : undefined,
  );
  try {
    proxy.setCustomValidity(VALIDITY_PROBE);
  } catch {
    // Older react-hook-form versions forward the call to any element, such as
    // a wrapper `div` that has no such method.
    return null;
  }
  const index = candidates.findIndex(
    ({ validity, validationMessage }, i) =>
      validity.customError &&
      (messages[i] === undefined || validationMessage === VALIDITY_PROBE),
  );
  proxy.setCustomValidity(messages[index] ?? "");
  return candidates[index] ?? null;
};

const getFormOwner = (element: HTMLElement): HTMLFormElement | null => {
  if (!("form" in element)) return element.closest("form");
  return typeof HTMLFormElement !== "undefined" &&
    element.form instanceof HTMLFormElement
    ? element.form
    : null;
};

const findFormElement = (
  control: Pick<Control, "_fields" | "_names">,
): HTMLFormElement | null => {
  if (typeof HTMLElement === "undefined") return null;
  for (const name of control._names.mount) {
    const field: Field | undefined = get(control._fields, name);
    if (!field?._f) continue;
    const fieldReference = getFieldReference(field);
    const element =
      fieldReference instanceof HTMLElement
        ? fieldReference
        : findControlledElement(field);
    const form = element && getFormOwner(element);
    if (form) return form;
  }
  return null;
};

const requestFormApproval = async (
  human: ToolExecutionContext["human"],
  type: "form-submit" | "form-reset",
) => {
  const decision: unknown = await human({ type });
  if (
    decision === true ||
    (typeof decision === "object" &&
      decision !== null &&
      "approved" in decision &&
      decision.approved === true)
  ) {
    return null;
  }
  return { success: false, message: "The user declined." } as const;
};

export type UseAssistantFormProps<
  TFieldValues extends FieldValues,
  TContext,
  TTransformedValues,
> = UseFormProps<TFieldValues, TContext, TTransformedValues> & {
  assistant?:
    | {
        /** Fields kept out of the form state shared with the model, in addition to password, one-time-code and card inputs detected in the DOM. */
        sensitiveFields?: readonly FieldPath<TFieldValues>[];
        tools?:
          | {
              set_form_field?:
                | {
                    render?:
                      | ToolCallMessagePartComponent<
                          z.infer<
                            (typeof formTools.set_form_field)["parameters"]
                          >,
                          unknown
                        >
                      | undefined;
                  }
                | undefined;
              submit_form?:
                | {
                    requireApproval?: boolean;
                    render?:
                      | ToolCallMessagePartComponent<
                          z.infer<(typeof formTools.submit_form)["parameters"]>,
                          unknown
                        >
                      | undefined;
                  }
                | undefined;
              reset_form?:
                | {
                    requireApproval?: boolean;
                    render?:
                      | ToolCallMessagePartComponent<
                          z.infer<(typeof formTools.reset_form)["parameters"]>,
                          unknown
                        >
                      | undefined;
                  }
                | undefined;
            }
          | undefined;
      }
    | undefined;
};

const isSensitiveElement = (element: unknown): boolean => {
  if (!(element instanceof HTMLElement)) return false;
  const autocomplete = (element.getAttribute("autocomplete") ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const autofillField =
    autocomplete.at(-1) === "webauthn"
      ? autocomplete.at(-2)
      : autocomplete.at(-1);
  return (
    (element instanceof HTMLInputElement && element.type === "password") ||
    (autofillField !== undefined &&
      (["current-password", "new-password", "one-time-code"].includes(
        autofillField,
      ) ||
        autofillField.startsWith("cc-")))
  );
};

const holdsStringValue = (
  element: unknown,
  current: unknown,
  value: unknown,
): boolean => {
  if (
    typeof HTMLInputElement !== "undefined" &&
    element instanceof HTMLInputElement &&
    element.type === "checkbox"
  ) {
    return typeof value !== "boolean";
  }
  if (typeof HTMLElement !== "undefined" && element instanceof HTMLElement) {
    return true;
  }
  return typeof current !== "number" && typeof current !== "boolean";
};

const holdsList = (field: Field, current: unknown): boolean => {
  const { ref, refs } = field._f;
  if (
    typeof HTMLElement === "undefined" ||
    !(getFieldReference(field) instanceof HTMLElement)
  ) {
    return Array.isArray(current);
  }
  if (ref.type !== "checkbox") return ref.type === "select-multiple";
  return Array.isArray(current) || (refs !== undefined && refs.length > 1);
};

const toFieldValue = (
  field: Field,
  current: unknown,
  value: string | number | boolean,
): unknown => {
  const list = holdsList(field, current);
  const held = list && Array.isArray(current) ? current[0] : current;
  if (list && (value === "" || (value === false && typeof held !== "boolean")))
    return [];
  if (list && value === true && field._f.ref.type === "checkbox") {
    return field._f.refs?.flatMap((box) =>
      box.value === undefined || (box.disabled && !box.checked)
        ? []
        : [box.value],
    );
  }
  const entry = holdsStringValue(getFieldReference(field), held, value)
    ? String(value)
    : value;
  return list ? [entry] : entry;
};

export const useAssistantForm = <
  TFieldValues extends FieldValues = FieldValues,
  TContext = any,
  TTransformedValues = TFieldValues,
>(
  props?: UseAssistantFormProps<TFieldValues, TContext, TTransformedValues>,
): UseFormReturn<TFieldValues, TContext, TTransformedValues> => {
  const form = useForm<TFieldValues, TContext, TTransformedValues>(props);
  const {
    control,
    getValues,
    setValue,
    reset,
    handleSubmit: baseHandleSubmit,
    formState: { isSubmitting },
  } = form;

  const pendingAssistantSubmitRef = useRef<PendingAssistantSubmit | null>(null);
  const detectedSensitiveFieldsRef = useRef(new Set<string>());
  const settleAssistantSubmit = useCallback((outcome: boolean) => {
    const pending = pendingAssistantSubmitRef.current;
    if (!pending) return;

    pendingAssistantSubmitRef.current = null;
    pending.resolve(outcome);
  }, []);
  const rejectAssistantSubmit = useCallback((error: unknown) => {
    const pending = pendingAssistantSubmitRef.current;
    if (!pending) return;

    pendingAssistantSubmitRef.current = null;
    pending.reject(error);
  }, []);

  useEffect(
    () => () => {
      const pending = pendingAssistantSubmitRef.current;
      if (!pending) return;

      pending.unmounted = true;
      pending.resolve(false);
    },
    [],
  );

  const handleSubmit = useCallback<
    UseFormReturn<TFieldValues, TContext, TTransformedValues>["handleSubmit"]
  >(
    (onValid, onInvalid) => {
      const submit = baseHandleSubmit(
        (...args) => {
          const pending = pendingAssistantSubmitRef.current;
          const event = args[1]?.nativeEvent ?? args[1];
          if (pending && pending.event === event) {
            pending.outcome = true;
            if (pending.unmounted) return;
          }
          return onValid(...args);
        },
        (...args) => {
          const pending = pendingAssistantSubmitRef.current;
          const event = args[1]?.nativeEvent ?? args[1];
          if (pending && pending.event === event) {
            pending.outcome = false;
            if (pending.unmounted) return;
          }
          return onInvalid?.(...args);
        },
      );

      return (async (event) => {
        const pending = pendingAssistantSubmitRef.current;
        const nativeEvent = event?.nativeEvent ?? event;
        const assistantSubmit =
          pending &&
          (pending.event === nativeEvent ||
            (pending.dispatching &&
              pending.event === undefined &&
              nativeEvent !== undefined))
            ? pending
            : null;
        if (assistantSubmit) {
          assistantSubmit.event = nativeEvent;
          assistantSubmit.handlerInvoked = true;
        }

        try {
          const result = await submit(event);
          if (
            assistantSubmit &&
            pendingAssistantSubmitRef.current === assistantSubmit
          ) {
            settleAssistantSubmit(assistantSubmit.outcome ?? true);
          }
          return result;
        } catch (error) {
          if (pendingAssistantSubmitRef.current === assistantSubmit) {
            rejectAssistantSubmit(error);
          }
          throw error;
        }
      }) as typeof submit;
    },
    [baseHandleSubmit, rejectAssistantSubmit, settleAssistantSubmit],
  );
  const assistantForm = useMemo<
    UseFormReturn<TFieldValues, TContext, TTransformedValues>
  >(
    () => ({
      ...form,
      handleSubmit,
      get formState() {
        return form.formState;
      },
    }),
    [form, handleSubmit],
  );

  const aui = useAui();
  const submitRequiresApproval =
    props?.assistant?.tools?.submit_form?.requireApproval !== false;
  const resetRequiresApproval =
    props?.assistant?.tools?.reset_form?.requireApproval !== false;
  const sensitiveFieldsKey = (props?.assistant?.sensitiveFields ?? []).join(
    "\n",
  );
  useEffect(() => {
    const collectSensitiveFields = () => {
      const sensitiveFields = new Set<string>(
        detectedSensitiveFieldsRef.current,
      );
      for (const name of sensitiveFieldsKey
        ? sensitiveFieldsKey.split("\n")
        : []) {
        sensitiveFields.add(toFieldPath(name));
      }
      for (const name of control._names.mount) {
        const field: Field | undefined = get(control._fields, name);
        if (typeof HTMLElement === "undefined") break;
        const fieldReference = getFieldReference(field);
        // A sensitive input with the same name elsewhere fails closed.
        const elements: unknown[] =
          fieldReference instanceof HTMLElement
            ? [fieldReference]
            : getElementsByFieldName(name);
        if (!elements.some(isSensitiveElement)) continue;
        const path = toFieldPath(name);
        detectedSensitiveFieldsRef.current.add(path);
        sensitiveFields.add(path);
      }
      return sensitiveFields;
    };

    const value: ModelContext = {
      tools: {
        set_form_field: tool({
          ...formTools.set_form_field,
          parameters: formTools.set_form_field.parameters,
          execute: async (args) => {
            // Only fields the form renders can be set, and sensitive fields
            // (and anything under one) stay out of the model's reach in both
            // directions.
            const path = toFieldPath(args.name);
            const name = [...control._names.mount].find(
              (mounted) => toFieldPath(mounted) === path,
            );
            const field: Field | undefined =
              name === undefined ? undefined : get(control._fields, name);
            const sensitiveFields = collectSensitiveFields();
            const segments = path.split(".");
            const underSensitive = segments.some((_, index) =>
              sensitiveFields.has(segments.slice(0, index + 1).join(".")),
            );
            if (name === undefined || !field?._f?.mount || underSensitive) {
              return {
                success: false,
                message: `The form has no field named "${args.name}" that can be set.`,
              };
            }
            const current: unknown = getValues(name as Path<TFieldValues>);
            const next = toFieldValue(field, current, args.value);
            // Mirrors react-hook-form's skipValidation for a change event, so
            // the write validates when typing into the field would.
            const { mode, reValidateMode } = control._options;
            const { isSubmitted, touchedFields } = control._formState;
            const shouldValidate =
              mode === "all" ||
              (!isSubmitted && mode === "onTouched"
                ? Boolean(get(touchedFields, name))
                : (isSubmitted ? reValidateMode : mode) === "onChange");
            setValue(
              name as Path<TFieldValues>,
              next as PathValue<TFieldValues, Path<TFieldValues>>,
              { shouldDirty: true, shouldValidate, delayError: true },
            );

            return { success: true };
          },
        }),
        submit_form: tool({
          ...formTools.submit_form,
          execute: async (_args, context) => {
            if (isSubmitting || pendingAssistantSubmitRef.current) {
              return {
                success: false,
                message: "The form is already submitting.",
              };
            }
            const submitCount = control._formState.submitCount;
            if (submitRequiresApproval) {
              const denied = await requestFormApproval(
                context.human,
                "form-submit",
              );
              if (denied) return denied;
            }
            if (
              control._formState.isSubmitting ||
              control._formState.submitCount !== submitCount ||
              pendingAssistantSubmitRef.current
            ) {
              return {
                success: false,
                message: "The form is already submitting.",
              };
            }
            const formElement = findFormElement(control);

            if (formElement) {
              if (!formElement.noValidate && !formElement.reportValidity()) {
                return {
                  success: false,
                  message:
                    "The form contains invalid fields and was not submitted.",
                };
              }

              let resolveSubmission: (outcome: boolean) => void = () => {};
              let rejectSubmission: (error: unknown) => void = () => {};
              const submissionResult = new Promise<boolean>(
                (resolve, reject) => {
                  resolveSubmission = resolve;
                  rejectSubmission = reject;
                },
              );
              const assistantSubmit: PendingAssistantSubmit = {
                dispatching: true,
                event: undefined,
                handlerInvoked: false,
                unmounted: false,
                outcome: undefined,
                resolve: resolveSubmission,
                reject: rejectSubmission,
              };
              pendingAssistantSubmitRef.current = assistantSubmit;
              const onSubmit = (event: SubmitEvent) => {
                if (
                  pendingAssistantSubmitRef.current === assistantSubmit &&
                  assistantSubmit.event === undefined
                ) {
                  assistantSubmit.event = event;
                }
                queueMicrotask(() => {
                  if (
                    pendingAssistantSubmitRef.current === assistantSubmit &&
                    !assistantSubmit.handlerInvoked
                  ) {
                    settleAssistantSubmit(true);
                  }
                });
              };

              formElement.addEventListener("submit", onSubmit, { once: true });
              try {
                formElement.requestSubmit();
              } catch (error) {
                settleAssistantSubmit(false);
                throw error;
              } finally {
                assistantSubmit.dispatching = false;
                formElement.removeEventListener("submit", onSubmit);
              }

              const dispatched = assistantSubmit.event !== undefined;
              if (!dispatched) {
                settleAssistantSubmit(false);
              }

              if (await submissionResult) return { success: true };
              return {
                success: false,
                message: assistantSubmit.unmounted
                  ? "The form is no longer available."
                  : dispatched
                    ? "The form contains invalid fields and was not submitted."
                    : "The form did not accept the submission.",
              };
            }

            return {
              success: false,
              message:
                "Unable retrieve the form element. This is a coding error.",
            };
          },
        }),
        reset_form: tool({
          ...formTools.reset_form,
          execute: async (_args, context) => {
            if (resetRequiresApproval) {
              const denied = await requestFormApproval(
                context.human,
                "form-reset",
              );
              if (denied) return denied;
            }
            reset();
            return { success: true };
          },
        }),
      },
    };

    return aui.modelContext.register({
      getModelContext: () => {
        const sensitiveFields = collectSensitiveFields();

        const omitSensitive = (current: unknown, path: string): unknown => {
          if (Array.isArray(current)) {
            return current.map((entry, index) => {
              const entryPath = path ? `${path}.${index}` : String(index);
              return sensitiveFields.has(entryPath)
                ? undefined
                : omitSensitive(entry, entryPath);
            });
          }
          if (
            current !== null &&
            typeof current === "object" &&
            (Object.getPrototypeOf(current) === Object.prototype ||
              Object.getPrototypeOf(current) === null)
          ) {
            return Object.fromEntries(
              Object.entries(current)
                .filter(
                  ([key]) =>
                    !sensitiveFields.has(path ? `${path}.${key}` : key),
                )
                .map(([key, entry]) => [
                  key,
                  omitSensitive(entry, path ? `${path}.${key}` : key),
                ]),
            );
          }
          return current;
        };

        return {
          ...value,
          system: `Form State:\n${JSON.stringify(omitSensitive(getValues(), ""))}`,
        };
      },
    });
  }, [
    control,
    setValue,
    getValues,
    aui,
    reset,
    isSubmitting,
    rejectAssistantSubmit,
    settleAssistantSubmit,
    submitRequiresApproval,
    resetRequiresApproval,
    sensitiveFieldsKey,
  ]);

  const renderFormFieldTool = props?.assistant?.tools?.set_form_field?.render;
  useEffect(() => {
    if (!renderFormFieldTool) return undefined;
    return aui.tools.setToolUI("set_form_field", renderFormFieldTool);
  }, [aui, renderFormFieldTool]);

  const renderSubmitFormTool = props?.assistant?.tools?.submit_form?.render;
  useEffect(() => {
    if (!renderSubmitFormTool) return undefined;
    return aui.tools.setToolUI("submit_form", renderSubmitFormTool);
  }, [aui, renderSubmitFormTool]);

  const renderResetFormTool = props?.assistant?.tools?.reset_form?.render;
  useEffect(() => {
    if (!renderResetFormTool) return undefined;
    return aui.tools.setToolUI("reset_form", renderResetFormTool);
  }, [aui, renderResetFormTool]);

  return assistantForm;
};
