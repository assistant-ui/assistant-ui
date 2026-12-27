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

const forms = new Map(
  Object.entries(FIXTURES).map(([name, element]) => [
    element.type,
    { name, element },
  ]),
);

it.each([...forms.values()])(
  "forwards the $name ref to the root SVG and clears it on unmount",
  ({ element }) => {
    const ref = createRef<SVGSVGElement>();
    const { container, unmount } = render(
      cloneElement(element as ReactElement<RefAttributes<SVGSVGElement>>, {
        ref,
      }),
    );
    expect(ref.current).toBeInstanceOf(SVGSVGElement);
    expect(ref.current).toBe(container.firstElementChild);
    unmount();
    expect(ref.current).toBeNull();
  },
);
