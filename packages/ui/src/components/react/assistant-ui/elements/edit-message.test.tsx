import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { EditMessage } from "./edit-message";

afterEach(cleanup);

it("disables Send for blank edits and saves a padded draft", () => {
  const onSave = vi.fn();
  const props = { discardedReplies: 0, editing: true, onSave };
  const { getByRole, rerender } = render(<EditMessage {...props} value="" />);
  const send = getByRole("button", { name: "Send" }) as HTMLButtonElement;

  expect(send.disabled).toBe(true);
  rerender(<EditMessage {...props} value="   " />);
  expect(send.disabled).toBe(true);
  send.click();
  expect(onSave).not.toHaveBeenCalled();

  rerender(<EditMessage {...props} value=" Draft " />);
  expect(send.disabled).toBe(false);
  send.click();
  expect(onSave).toHaveBeenCalledOnce();
});

it("keeps the message readable without offering unavailable edit actions", () => {
  const props = { discardedReplies: 0, value: "Draft" };
  const { getByRole, getByText, queryByRole, rerender } = render(
    <EditMessage {...props} editing={false} />,
  );
  expect(getByText("Draft")).toBeTruthy();
  expect(queryByRole("button")).toBeNull();

  rerender(<EditMessage {...props} editing onCancel={vi.fn()} />);
  expect((getByRole("textbox") as HTMLTextAreaElement).readOnly).toBe(true);
  expect(queryByRole("button", { name: "Send" })).toBeNull();
  expect(getByRole("button", { name: "Cancel" })).toBeTruthy();

  rerender(<EditMessage {...props} editing onSave={vi.fn()} />);
  expect(queryByRole("button", { name: "Cancel" })).toBeNull();
});

it("lets the caller edit and cancel a draft", () => {
  const onStartEdit = vi.fn();
  const onValueChange = vi.fn();
  const onCancel = vi.fn();
  const props = {
    discardedReplies: 0,
    value: "Original",
    onStartEdit,
    onValueChange,
    onCancel,
  };
  const { getByRole, rerender } = render(
    <EditMessage {...props} editing={false} />,
  );
  getByRole("button", { name: "Original" }).click();
  expect(onStartEdit).toHaveBeenCalledOnce();

  rerender(<EditMessage {...props} editing />);
  fireEvent.change(getByRole("textbox"), { target: { value: " Draft " } });
  expect(onValueChange).toHaveBeenCalledWith(" Draft ");
  getByRole("button", { name: "Cancel" }).click();
  expect(onCancel).toHaveBeenCalledOnce();
});
