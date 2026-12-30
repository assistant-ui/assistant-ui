import { act, type ComponentType, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BranchPickerNext } from "./branchPicker/BranchPickerNext";
import { BranchPickerPrevious } from "./branchPicker/BranchPickerPrevious";
import { ComposerCancel } from "./composer/ComposerCancel";
import { ComposerSend } from "./composer/ComposerSend";
import { ThreadListItemArchive } from "./threadListItem/ThreadListItemArchive";
import { ThreadListItemDelete } from "./threadListItem/ThreadListItemDelete";

const h = vi.hoisted(() => ({
  action: vi.fn<(name: string) => void>(),
  disabled: false,
}));

vi.mock("@assistant-ui/core/react", async (importOriginal) => {
  const hook = (name: string) => () => ({
    [name]: () => h.action(name),
    disabled: h.disabled,
  });
  return {
    ...(await importOriginal<typeof import("@assistant-ui/core/react")>()),
    useBranchPickerNext: hook("next"),
    useBranchPickerPrevious: hook("previous"),
    useComposerCancel: hook("cancel"),
    useComposerSend: hook("send"),
    useThreadListItemArchive: hook("archive"),
    useThreadListItemDelete: hook("delete"),
  };
});

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

type PressState = { pressed: boolean; disabled?: boolean };

type Pressable = ComponentType<{
  testID?: string;
  disabled?: boolean | undefined;
  children: ReactNode | ((state: PressState) => ReactNode);
}>;

describe("pressable primitives", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    h.disabled = false;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const press = async (Component: Pressable, disabled?: boolean) => {
    await act(async () =>
      root.render(
        <Component testID="target" disabled={disabled}>
          label
        </Component>,
      ),
    );
    const target = container.querySelector('[data-testid="target"]')!;
    expect(target.textContent).toBe("label");
    await act(async () => {
      target.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });
  };

  it.each([
    ["ComposerCancel", ComposerCancel, "cancel"],
    ["ComposerSend", ComposerSend, "send"],
    ["BranchPickerNext", BranchPickerNext, "next"],
    ["BranchPickerPrevious", BranchPickerPrevious, "previous"],
  ] as [string, Pressable, string][])(
    "%s runs its action unless its hook or its own disabled prop, which wins, disables it",
    async (_, Component, action) => {
      await press(Component);
      expect(h.action.mock.calls).toEqual([[action]]);

      await press(Component, true);
      h.disabled = true;
      await press(Component);
      expect(h.action).toHaveBeenCalledTimes(1);

      await press(Component, false);
      expect(h.action).toHaveBeenCalledTimes(2);
    },
  );

  it.each([
    ["ThreadListItemArchive", ThreadListItemArchive, "archive"],
    ["ThreadListItemDelete", ThreadListItemDelete, "delete"],
  ] as [string, Pressable, string][])(
    "%s runs its action unless its disabled prop is set",
    async (_, Component, action) => {
      await press(Component);
      await press(Component, true);
      expect(h.action.mock.calls).toEqual([[action]]);
    },
  );

  it.each([
    ["BranchPickerNext", BranchPickerNext],
    ["BranchPickerPrevious", BranchPickerPrevious],
  ] as [string, Pressable][])(
    "%s passes its effective disabled state to function children",
    async (_, Component) => {
      h.disabled = true;
      const children = vi.fn((state: PressState) =>
        state.disabled ? "disabled" : "enabled",
      );

      await act(async () => root.render(<Component>{children}</Component>));
      expect(children.mock.lastCall![0]).toMatchObject({
        pressed: false,
        disabled: true,
      });
      expect(container.textContent).toBe("disabled");

      await act(async () =>
        root.render(<Component disabled={false}>{children}</Component>),
      );
      expect(children.mock.lastCall![0]).toMatchObject({
        pressed: false,
        disabled: false,
      });
      expect(container.textContent).toBe("enabled");
    },
  );

  it.each([false, true])(
    "ComposerSend passes its press state (%s) to function children",
    async (pressed) => {
      await act(async () =>
        root.render(
          <ComposerSend testOnly_pressed={pressed}>
            {(state) => (state.pressed ? "pressed" : "idle")}
          </ComposerSend>,
        ),
      );
      expect(container.textContent).toBe(pressed ? "pressed" : "idle");
    },
  );
});
