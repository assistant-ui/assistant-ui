"use client";

import { useEffect, useInsertionEffect, useRef, useState } from "react";
import type {
  SuggestionAdapter,
  ThreadMessage,
  ThreadSuggestion,
} from "@assistant-ui/core";
import { consumeSuggestionResult } from "@assistant-ui/core/internal";
import { useReplaySafeEffect } from "@assistant-ui/store/internal";

const EMPTY_SUGGESTIONS: readonly ThreadSuggestion[] = [];

export const useGeneratedSuggestions = (
  suggestionAdapter: SuggestionAdapter | undefined,
  messages: readonly ThreadMessage[],
  isRunning: boolean,
): readonly ThreadSuggestion[] => {
  const [suggestions, setSuggestions] =
    useState<readonly ThreadSuggestion[]>(EMPTY_SUGGESTIONS);
  const controllerRef = useRef<AbortController | null>(null);
  const wasRunningRef = useRef(false);
  const messagesRef = useRef(messages);
  useInsertionEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  const adapterKey = suggestionAdapter?.key;
  const adapterRef = useRef(suggestionAdapter);
  const lastAdapterKeyRef = useRef(adapterKey);
  const adapterReplacedRef = useRef(false);
  useInsertionEffect(() => {
    const previousAdapter = adapterRef.current;
    adapterRef.current = suggestionAdapter;
    const adapterReplaced =
      previousAdapter !== undefined &&
      suggestionAdapter !== undefined &&
      lastAdapterKeyRef.current !== adapterKey;
    adapterReplacedRef.current ||= adapterReplaced;
    if (suggestionAdapter === undefined || adapterReplaced) {
      controllerRef.current?.abort();
    }
    lastAdapterKeyRef.current = adapterKey;
  }, [adapterKey, suggestionAdapter]);
  const hasAdapter = suggestionAdapter !== undefined;
  const adapterPresentRef = useRef(hasAdapter);

  useEffect(() => {
    const clearSuggestions = () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      setSuggestions((prev) => (prev.length === 0 ? prev : EMPTY_SUGGESTIONS));
    };

    const adapter = adapterRef.current;
    const adapterRestored = hasAdapter && !adapterPresentRef.current;
    adapterPresentRef.current = hasAdapter;
    const adapterReplaced = adapterReplacedRef.current;
    adapterReplacedRef.current = false;
    if (!adapter) {
      clearSuggestions();
      wasRunningRef.current = isRunning;
      return;
    }

    if (adapterReplaced) clearSuggestions();

    if (isRunning) {
      if (!wasRunningRef.current) {
        clearSuggestions();
      }
      wasRunningRef.current = true;
      return;
    }

    if (!wasRunningRef.current && !adapterReplaced && !adapterRestored) return;
    wasRunningRef.current = false;

    const currentMessages = messagesRef.current;
    const last = currentMessages.at(-1);
    if (last?.role !== "assistant") return;
    if (last.status?.type === "requires-action") return;

    const controller = new AbortController();
    controllerRef.current = controller;
    const { signal } = controller;

    void (async () => {
      try {
        const promiseOrGenerator = adapter.generate({
          messages: currentMessages,
          signal,
        });

        await consumeSuggestionResult(promiseOrGenerator, {
          signal,
          onUpdate: (nextSuggestions) => {
            if (controllerRef.current !== controller) return;
            setSuggestions(nextSuggestions);
          },
        });
      } catch {}
    })();
  }, [adapterKey, hasAdapter, isRunning]);

  useReplaySafeEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  return suggestions;
};
