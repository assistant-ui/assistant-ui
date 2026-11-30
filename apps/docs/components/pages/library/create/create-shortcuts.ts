"use client";

import { useEffect, useRef } from "react";

export type CreateShortcutHandlers = {
  navigate: () => void;
  shuffle: () => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
};

const OPEN_LAYER = '[role="dialog"], [role="alertdialog"], [role="menu"]';

// Duck-typed because a key event from the preview frame carries elements of another realm, where instanceof fails.
function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as Partial<HTMLElement> | null;
  if (!element || element.nodeType !== 1) return false;
  if (element.isContentEditable) return true;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName ?? "");
}

const inLayer = (target: EventTarget | null) =>
  !!(target as Partial<Element> | null)?.closest?.(OPEN_LAYER);

export function createShortcutListener(
  getHandlers: () => CreateShortcutHandlers,
) {
  return (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || event.altKey) return;
    const key = event.key.toLowerCase();
    const mod = event.metaKey || event.ctrlKey;
    const navigate = mod && !event.shiftKey && key === "p";
    if (navigate) event.preventDefault();

    if (isTypingTarget(event.target)) return;
    if (inLayer(event.target) || document.querySelector(OPEN_LAYER)) return;

    const handlers = getHandlers();
    if (navigate) {
      handlers.navigate();
      return;
    }
    if (mod && key === "z") {
      event.preventDefault();
      if (event.shiftKey) handlers.redo();
      else handlers.undo();
      return;
    }
    if (mod || event.repeat || key !== "r") return;
    event.preventDefault();
    if (event.shiftKey) handlers.reset();
    else handlers.shuffle();
  };
}

export function useCreateShortcuts(handlers: CreateShortcutHandlers) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    const listener = createShortcutListener(() => handlersRef.current);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
