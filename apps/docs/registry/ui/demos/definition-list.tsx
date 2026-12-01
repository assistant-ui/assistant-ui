"use client";

import {
  Definition,
  DefinitionAnnotation,
  DefinitionDetails,
  DefinitionList,
  DefinitionName,
  DefinitionTerm,
} from "@/registry/ui/base/definition-list";

const frame = "flex flex-wrap items-center justify-center gap-4 p-10";

export function DefinitionListDemo() {
  return (
    <div className={frame}>
      <DefinitionList className="max-w-xl">
        <Definition>
          <DefinitionTerm>
            <DefinitionName>commands</DefinitionName>
            <DefinitionAnnotation>
              {"Record<string, string>"}
            </DefinitionAnnotation>
          </DefinitionTerm>
          <DefinitionDetails>
            Tab label to command line, in display order.
          </DefinitionDetails>
        </Definition>
        <Definition>
          <DefinitionTerm>
            <DefinitionName>storageKey?</DefinitionName>
            <DefinitionAnnotation>string</DefinitionAnnotation>
          </DefinitionTerm>
          <DefinitionDetails>
            Persists the selected tab and keeps every instance with the same key
            in sync.
          </DefinitionDetails>
        </Definition>
        <Definition>
          <DefinitionTerm>
            <DefinitionName>onValueChange?</DefinitionName>
            <DefinitionAnnotation>
              {"(value: string) => void"}
            </DefinitionAnnotation>
          </DefinitionTerm>
          <DefinitionDetails>
            Called when the user picks a tab.
          </DefinitionDetails>
        </Definition>
      </DefinitionList>
    </div>
  );
}
