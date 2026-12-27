// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import {
  cloneElement,
  createRef,
  type ReactElement,
  type RefAttributes,
} from "react";
import { afterEach, expect, it } from "vitest";
import { FIXTURES } from "./testUtils";

afterEach(cleanup);

it("forwards refs to the mounted SVG on every chart form", () => {
  for (const [name, element] of Object.entries(FIXTURES)) {
    const ref = createRef<SVGSVGElement>();
    const { container, unmount } = render(
      cloneElement(element as ReactElement<RefAttributes<SVGSVGElement>>, {
        ref,
      }),
    );
    expect.soft(ref.current, name).toBeInstanceOf(SVGSVGElement);
    expect.soft(ref.current, name).toBe(container.firstElementChild);
    unmount();
    expect.soft(ref.current, name).toBeNull();
  }
});
