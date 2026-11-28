"use client";

import { renderGenerativeUI } from "@assistant-ui/generative-ui/react";
import { styledGenerativeUILibrary } from "@/registry/assistant-ui/elements/generative-ui";
import { DemoSurface } from "@/registry/assistant-ui/examples/lib/surface";

const tree = {
  $type: "Card",
  children: [
    {
      $type: "Row",
      $key: "header",
      justify: "between",
      align: "center",
      children: [
        {
          $type: "Text",
          $key: "city",
          value: "Austin, TX",
          color: "secondary",
        },
        { $type: "Icon", $key: "icon", name: "sun", size: "lg" },
      ],
    },
    {
      $type: "Text",
      $key: "temp",
      value: "94°F",
      size: "3xl",
      weight: "bold",
    },
    {
      $type: "Text",
      $key: "description",
      value: "Sunny, feels like 98°F",
      color: "secondary",
    },
  ],
};

export function AuiGenerativeUIDemo() {
  return (
    <DemoSurface>
      <div
        data-aui-theme="elements"
        className="aui-gallery w-full max-w-sm origin-center scale-[0.85]"
      >
        {renderGenerativeUI(tree, styledGenerativeUILibrary, {
          status: "done",
        })}
      </div>
    </DemoSurface>
  );
}
