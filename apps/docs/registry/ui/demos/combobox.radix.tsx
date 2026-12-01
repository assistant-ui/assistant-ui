"use client";

import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
} from "@/registry/ui/radix/combobox";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function ComboboxDemo() {
  const runtimes = [
    "AI SDK",
    "LangGraph",
    "LangChain",
    "Mastra",
    "External Store",
    "Local",
  ];
  return (
    <div className={frame}>
      <Combobox items={runtimes} defaultValue="AI SDK">
        <ComboboxInput
          className="w-56"
          placeholder="Search runtimes…"
          aria-label="Search runtimes"
        />
        <ComboboxContent>
          <ComboboxEmpty>No runtimes found.</ComboboxEmpty>
          <ComboboxList>
            {(runtime: string) => (
              <ComboboxItem key={runtime} value={runtime}>
                {runtime}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

export function ComboboxGroupsDemo() {
  const groups = [
    {
      value: "Frameworks",
      items: ["AI SDK", "LangGraph", "LangChain", "Mastra"],
    },
    { value: "Custom", items: ["External Store", "Local"] },
  ];
  return (
    <div className={frame}>
      <Combobox items={groups}>
        <ComboboxInput
          className="w-56"
          placeholder="Search runtimes…"
          aria-label="Search runtimes"
        />
        <ComboboxContent>
          <ComboboxEmpty>No runtimes found.</ComboboxEmpty>
          <ComboboxList>
            {(group: { value: string; items: string[] }) => (
              <ComboboxGroup key={group.value} items={group.items}>
                <ComboboxLabel>{group.value}</ComboboxLabel>
                <ComboboxCollection>
                  {(runtime: string) => (
                    <ComboboxItem key={runtime} value={runtime}>
                      {runtime}
                    </ComboboxItem>
                  )}
                </ComboboxCollection>
              </ComboboxGroup>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

export function ComboboxStatesDemo() {
  const runtimes = ["AI SDK", "LangGraph", "LangChain", "Mastra"];
  return (
    <div className={frame}>
      <Combobox items={runtimes} defaultValue="LangGraph">
        <ComboboxInput
          className="w-56"
          showClear
          placeholder="Search runtimes…"
          aria-label="Search runtimes"
        />
        <ComboboxContent>
          <ComboboxEmpty>No runtimes found.</ComboboxEmpty>
          <ComboboxList>
            {(runtime: string) => (
              <ComboboxItem key={runtime} value={runtime}>
                {runtime}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <Combobox items={runtimes} defaultValue="AI SDK" disabled>
        <ComboboxInput
          className="w-56"
          placeholder="Search runtimes…"
          aria-label="Search runtimes"
        />
        <ComboboxContent>
          <ComboboxEmpty>No runtimes found.</ComboboxEmpty>
          <ComboboxList>
            {(runtime: string) => (
              <ComboboxItem key={runtime} value={runtime}>
                {runtime}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
