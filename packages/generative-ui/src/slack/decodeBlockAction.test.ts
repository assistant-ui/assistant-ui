import { describe, expect, it } from "vitest";
import { decodeBlockAction } from "./decodeBlockAction";

describe("decodeBlockAction", () => {
  it.each([
    "{}",
    '{"sku":"typed text","qty":2}',
    '{"type":"other","$input":"typed text"}',
  ])("preserves plain-text input containing JSON verbatim: %s", (value) => {
    expect(
      decodeBlockAction({
        type: "plain_text_input",
        action_id: "leave_note",
        value,
      }),
    ).toEqual({ type: "leave_note", $input: value });
  });

  it("keeps typed text distinct from a button's serialized payload", () => {
    const value = '{"sku":"abc123","$input":"ignored"}';
    expect(
      decodeBlockAction({ type: "button", action_id: "buy_item", value }),
    ).toEqual({
      type: "buy_item",
      sku: "abc123",
    });
  });

  it("decodes a button action, spreading its JSON value into the payload", () => {
    const action = {
      action_id: "buy_item",
      value: JSON.stringify({ sku: "abc123", qty: 2 }),
    };
    expect(decodeBlockAction(action)).toEqual({
      type: "buy_item",
      sku: "abc123",
      qty: 2,
    });
  });

  it("resolves nested field references from named plain-text input state", () => {
    const blockId = `aui:0:${JSON.stringify([["note", "note"]])}`;
    expect(
      decodeBlockAction(
        {
          action_id: "save",
          value: JSON.stringify({ context: { note: { $field: "note" } } }),
        },
        {
          [blockId]: {
            note: { type: "plain_text_input", value: "edited" },
          },
        },
      ),
    ).toEqual({ type: "save", context: { note: "edited" } });
  });

  it("maps each action in a shared block and preserves empty checkbox selections", () => {
    const blockId = `aui:1:${JSON.stringify([
      ["choose_plan", "plan"],
      ["choose_tags", "tags"],
      ["choose_date", "date"],
      ["choose_size", "size"],
    ])}`;
    expect(
      decodeBlockAction(
        {
          action_id: "submit",
          value: JSON.stringify({
            context: {
              plan: { $field: "plan" },
              tags: { $field: "tags" },
              date: { $field: "date" },
              size: { $field: "size" },
              missing: { $field: "missing" },
            },
          }),
        },
        {
          [blockId]: {
            choose_plan: {
              type: "static_select",
              selected_option: { value: "pro" },
            },
            choose_tags: { type: "checkboxes", selected_options: [] },
            choose_date: { type: "datepicker", selected_date: "2026-09-25" },
            choose_size: {
              type: "radio_buttons",
              selected_option: { value: "small" },
            },
          },
        },
      ),
    ).toEqual({
      type: "submit",
      context: {
        plan: "pro",
        tags: [],
        date: "2026-09-25",
        size: "small",
      },
    });
  });

  it.each([
    { type: "plain_text_input", value: null },
    { type: "number_input", value: null },
    { type: "datepicker", selected_date: null },
    { type: "static_select", selected_option: null },
    { type: "radio_buttons", selected_option: null },
  ])(
    "resolves a field reference to an empty $type to an empty string rather than the fallback",
    (control) => {
      const blockId = `aui:0:${JSON.stringify([["edit_cc", "cc"]])}`;
      const action = {
        action_id: "send",
        value: JSON.stringify({ cc: { $field: "cc", fallback: "prefilled" } }),
      };
      expect(
        decodeBlockAction(action, { [blockId]: { edit_cc: control } }),
      ).toEqual({ type: "send", cc: "" });
      expect(decodeBlockAction(action, { [blockId]: {} })).toEqual({
        type: "send",
        cc: "prefilled",
      });
    },
  );

  it("decodes a static_select action, reading $input from selected_option.value", () => {
    const action = {
      action_id: "choose_color",
      selected_option: {
        value: "red",
        text: { type: "plain_text", text: "Red" },
      },
    };
    expect(decodeBlockAction(action)).toEqual({
      type: "choose_color",
      $input: "red",
    });
  });

  it("decodes a datepicker action, reading $input from selected_date", () => {
    const action = { action_id: "pick_date", selected_date: "2026-07-15" };
    expect(decodeBlockAction(action)).toEqual({
      type: "pick_date",
      $input: "2026-07-15",
    });
  });

  it("decodes a number input action as a number", () => {
    expect(
      decodeBlockAction({
        type: "number_input",
        action_id: "set_quantity",
        value: "3.5",
      }),
    ).toEqual({ type: "set_quantity", $input: 3.5 });
  });

  it("decodes a checkboxes action, reading $input from selected_options[].value", () => {
    const action = {
      action_id: "toggle_opts",
      selected_options: [{ value: "a" }, { value: "b" }],
    };
    expect(decodeBlockAction(action)).toEqual({
      type: "toggle_opts",
      $input: ["a", "b"],
    });
  });

  it("decodes a radio_buttons action, reading $input from selected_option.value", () => {
    const action = {
      action_id: "select_plan",
      selected_option: { value: "pro" },
    };
    expect(decodeBlockAction(action)).toEqual({
      type: "select_plan",
      $input: "pro",
    });
  });

  it("treats a value that parses to a non-object JSON literal as the raw-string $input instead of swallowing it", () => {
    for (const value of ["42", "true", "null", "[1]"]) {
      expect(decodeBlockAction({ action_id: "note", value })).toEqual({
        type: "note",
        $input: value,
      });
    }
  });

  it("uses the raw value as $input when it is not JSON", () => {
    const action = { action_id: "leave_note", value: "hello world" };
    expect(decodeBlockAction(action)).toEqual({
      type: "leave_note",
      $input: "hello world",
    });
  });

  it("spreads a JSON value into the payload and separately captures the runtime selection as $input", () => {
    const action = {
      action_id: "combo_case",
      value: JSON.stringify({ context: "c1" }),
      selected_option: { value: "x" },
    };
    expect(decodeBlockAction(action)).toEqual({
      type: "combo_case",
      context: "c1",
      $input: "x",
    });
  });

  it("drops a $input key inside the JSON value payload when nothing was selected", () => {
    const action = {
      action_id: "spoof_case",
      value: JSON.stringify({ context: "c1", $input: "spoofed" }),
    };
    const decoded = decodeBlockAction(action);
    expect(decoded).toEqual({ type: "spoof_case", context: "c1" });
    expect(decoded !== undefined && "$input" in decoded).toBe(false);
  });

  it("drops a payload $input in favor of the runtime selection", () => {
    const action = {
      action_id: "spoof_case",
      value: JSON.stringify({ $input: "spoofed" }),
      selected_option: { value: "x" },
    };
    expect(decodeBlockAction(action)).toEqual({
      type: "spoof_case",
      $input: "x",
    });
  });

  it("ignores a non-string value without throwing", () => {
    expect(decodeBlockAction({ action_id: "weird", value: 42 })).toEqual({
      type: "weird",
    });
  });

  it("returns undefined for malformed or non-actionable input", () => {
    const malformed: unknown[] = [
      null,
      undefined,
      42,
      "just a string",
      true,
      [],
      {},
      { action_id: 123 },
      { action_id: "" },
    ];
    for (const input of malformed) {
      expect(decodeBlockAction(input)).toBeUndefined();
    }
  });
});
