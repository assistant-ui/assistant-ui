// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import * as ActionBarMorePrimitive from "./actionBarMore";
import * as ThreadListItemMorePrimitive from "./threadListItemMore";

describe("dropdown menu primitive render props", () => {
  it.each([
    [
      "ActionBarMorePrimitive.Trigger",
      ActionBarMorePrimitive.Root,
      ActionBarMorePrimitive.Trigger,
    ],
    [
      "ThreadListItemMorePrimitive.Trigger",
      ThreadListItemMorePrimitive.Root,
      ThreadListItemMorePrimitive.Trigger,
    ],
  ])("%s render matches asChild", (_name, Root, Trigger) => {
    const renderHtml = renderToStaticMarkup(
      <Root open>
        <Trigger render={<button type="button" className="trigger" />}>
          More
        </Trigger>
      </Root>,
    );

    const asChildHtml = renderToStaticMarkup(
      <Root open>
        <Trigger asChild>
          <button type="button" className="trigger">
            More
          </button>
        </Trigger>
      </Root>,
    );

    expect(renderHtml).toBe(asChildHtml);
  });

  afterEach(cleanup);

  it.each([
    ["ActionBarMorePrimitive", ActionBarMorePrimitive],
    ["ThreadListItemMorePrimitive", ThreadListItemMorePrimitive],
  ] as const)("%s renders the supplied menu elements", async (_, Menu) => {
    render(
      <Menu.Root open>
        <Menu.Trigger>More</Menu.Trigger>
        <Menu.Content render={<div data-testid="content" />}>
          <Menu.Item render={<div data-testid="item" />}>Edit</Menu.Item>
          <Menu.Separator render={<div data-testid="separator" />} />
        </Menu.Content>
      </Menu.Root>,
    );
    expect(await screen.findByRole("menu")).toBe(screen.getByTestId("content"));
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBe(
      screen.getByTestId("item"),
    );
    expect(screen.getByRole("separator")).toBe(screen.getByTestId("separator"));
  });
});
