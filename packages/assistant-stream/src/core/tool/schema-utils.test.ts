import { describe, expect, it } from "vitest";
import type { JSONSchema7 } from "json-schema";
import type { StandardJSONSchemaV1 } from "@standard-schema/spec";
import {
  toJSONSchema,
  toPartialJSONSchema,
  toToolsJSONSchema,
} from "./schema-utils";
import type { Tool } from "./tool-types";

const DRAFT_2020_12 = "https://json-schema.org/draft/2020-12/schema";
const EMPTY_PARAMS: JSONSchema7 = { type: "object", properties: {} };

const makeStandardSchema = ({
  vendor = "test",
  input,
  extra,
  asFunction = false,
}: {
  vendor?: string;
  input?: (options: StandardJSONSchemaV1.Options) => Record<string, unknown>;
  extra?: Record<string, unknown>;
  asFunction?: boolean;
} = {}) => {
  const standard = {
    version: 1 as const,
    vendor,
    validate: () => ({ value: {} }),
    ...(input
      ? { jsonSchema: { input, output: () => ({ type: "object" }) } }
      : {}),
    ...extra,
  };
  return asFunction
    ? Object.assign(() => {}, { "~standard": standard })
    : { "~standard": standard };
};

describe("toJSONSchema", () => {
  it.each([
    { label: "object", vendor: "test", asFunction: false },
    { label: "function", vendor: "arktype", asFunction: true },
  ])(
    "converts a $label Standard JSON Schema with the draft-07 target",
    ({ vendor, asFunction }) => {
      let receivedOptions: StandardJSONSchemaV1.Options | undefined;
      const schema = makeStandardSchema({
        vendor,
        asFunction,
        input: (options) => {
          receivedOptions = options;
          return { type: "object", properties: { name: { type: "string" } } };
        },
      });

      const expected = {
        type: "object",
        properties: { name: { type: "string" } },
      };
      expect(toJSONSchema(schema as never)).toEqual(expected);
      expect(receivedOptions).toEqual({ target: "draft-07" });
    },
  );

  it("passes the draft-07 target to a toJSONSchema() method", () => {
    let receivedOptions: StandardJSONSchemaV1.Options | undefined;
    const schema = {
      toJSONSchema: (options: StandardJSONSchemaV1.Options) => {
        receivedOptions = options;
        return {
          $schema:
            options.target === "draft-07"
              ? "http://json-schema.org/draft-07/schema#"
              : DRAFT_2020_12,
          type: "object",
          properties: { age: { type: "number" } },
        };
      },
    };

    expect(toJSONSchema(schema as never)).toEqual({
      $schema: "http://json-schema.org/draft-07/schema#",
      type: "object",
      properties: { age: { type: "number" } },
    });
    expect(receivedOptions).toEqual({ target: "draft-07" });
  });

  it("converts an object with a toJSON() method and passes through plain JSONSchema7", () => {
    const schemaWithToJSON = {
      toJSON: () => ({
        type: "object",
        properties: { active: { type: "boolean" } },
      }),
    };
    expect(toJSONSchema(schemaWithToJSON as never)).toEqual({
      type: "object",
      properties: { active: { type: "boolean" } },
    });

    const plainSchema: JSONSchema7 = {
      type: "object",
      properties: { email: { type: "string", format: "email" } },
      required: ["email"],
    };
    expect(toJSONSchema(plainSchema)).toEqual(plainSchema);
  });

  it.each([
    {
      label: "StandardSchema over toJSONSchema()",
      schema: {
        ...makeStandardSchema({
          input: () => ({ type: "string", description: "from standard" }),
        }),
        toJSONSchema: () => ({ type: "number", description: "from method" }),
      },
      expected: { type: "string", description: "from standard" },
    },
    {
      label: "toJSONSchema() over toJSON()",
      schema: {
        toJSONSchema: () => ({
          type: "string",
          description: "from toJSONSchema",
        }),
        toJSON: () => ({ type: "number", description: "from toJSON" }),
      },
      expected: { type: "string", description: "from toJSONSchema" },
    },
  ])("prioritizes $label", ({ schema, expected }) => {
    expect(toJSONSchema(schema as never)).toEqual(expected);
  });

  it.each([
    {
      label: "non-spec ~standard.toJSONSchema hook",
      schema: makeStandardSchema({
        extra: {
          toJSONSchema: () => ({
            type: "object",
            properties: { name: { type: "string" } },
          }),
        },
      }),
      expectedError: 'Could not convert the "test" schema to JSON Schema',
    },
    {
      label: "object Standard Schema with no converter",
      schema: makeStandardSchema({ vendor: "test" }),
      expectedError: "wrap the schema with test's Standard JSON Schema helper",
    },
    {
      label: "function Standard Schema with no converter",
      schema: makeStandardSchema({ vendor: "arktype", asFunction: true }),
      expectedError: 'Could not convert the "arktype" schema',
    },
    {
      label: "Zod Standard Schema with no converter",
      schema: makeStandardSchema({ vendor: "zod" }),
      expectedError: "convert it with z.toJSONSchema(schema)",
    },
  ])("throws a helpful error for $label", ({ schema, expectedError }) => {
    expect(() => toJSONSchema(schema as never)).toThrow(expectedError);
  });

  it("rejects a Standard JSON Schema converter that ignores the draft-07 target", () => {
    const schema = makeStandardSchema({
      input: () => ({ $schema: DRAFT_2020_12, type: "object" }),
    });

    expect(() => toJSONSchema(schema)).toThrow(
      `asked for a draft-07 JSON Schema and returned "${DRAFT_2020_12}"`,
    );
  });

  it.each([
    "http://json-schema.org/draft-07/schema#",
    "http://json-schema.org/draft-07/schema",
    "https://json-schema.org/draft-07/schema#",
    "https://json-schema.org/draft-07/schema",
  ])("accepts draft-07 dialect id %s", ($schema) => {
    const schema = makeStandardSchema({
      input: () => ({ type: "object", $schema }),
    });
    expect(toJSONSchema(schema)).toEqual({ $schema, type: "object" });
  });

  it("accepts an undeclared dialect from the Standard JSON Schema converter", () => {
    const undeclared = {
      type: "object",
      properties: { item: { $ref: "#/$defs/item" } },
      $defs: { item: { type: "string" } },
    };
    const schema = makeStandardSchema({ input: () => undeclared });
    expect(toJSONSchema(schema)).toEqual(undeclared);
  });

  it.each([
    {
      label: "toJSONSchema() method",
      schema: {
        toJSONSchema: () => ({ $schema: DRAFT_2020_12, type: "object" }),
      },
    },
    {
      label: "toJSON() method",
      schema: {
        toJSON: () => ({ $schema: DRAFT_2020_12, type: "object" }),
      },
    },
    {
      label: "plain JSON Schema",
      schema: { $schema: DRAFT_2020_12, type: "object" as const },
    },
  ])("passes through another dialect from $label", ({ schema }) => {
    expect(toJSONSchema(schema as never)).toEqual({
      $schema: DRAFT_2020_12,
      type: "object",
    });
  });
});

describe("toPartialJSONSchema", () => {
  it.each([
    {
      label: "flat object with additionalProperties",
      input: {
        type: "object" as const,
        properties: {
          name: { type: "string" as const },
          age: { type: "number" as const },
        },
        required: ["name", "age"],
        additionalProperties: false,
      },
      expected: {
        type: "object",
        properties: { name: { type: "string" }, age: { type: "number" } },
        additionalProperties: false,
      },
    },
    {
      label: "nested object with properties",
      input: {
        type: "object" as const,
        properties: {
          address: {
            type: "object" as const,
            properties: {
              street: { type: "string" as const },
              city: { type: "string" as const },
            },
            required: ["street", "city"],
          },
        },
        required: ["address"],
      },
      expected: {
        type: "object",
        properties: {
          address: {
            type: "object",
            properties: {
              street: { type: "string" },
              city: { type: "string" },
            },
          },
        },
      },
    },
    {
      label: "nested object without properties",
      input: {
        type: "object" as const,
        properties: {
          settings: {
            type: "object" as const,
            required: ["name"],
            additionalProperties: { type: "string" as const },
          },
        },
        required: ["settings"],
      },
      expected: {
        type: "object",
        properties: {
          settings: {
            type: "object",
            additionalProperties: { type: "string" },
          },
        },
      },
    },
    {
      label: "array items left unchanged",
      input: {
        type: "object" as const,
        properties: {
          tags: {
            type: "array" as const,
            items: {
              type: "object" as const,
              properties: { label: { type: "string" as const } },
              required: ["label"],
            },
          },
        },
        required: ["tags"],
      },
      expected: {
        type: "object",
        properties: {
          tags: {
            type: "array",
            items: {
              type: "object",
              properties: { label: { type: "string" } },
              required: ["label"],
            },
          },
        },
      },
    },
    {
      label: "schema with no required field",
      input: {
        type: "object" as const,
        properties: { x: { type: "string" as const } },
      },
      expected: {
        type: "object",
        properties: { x: { type: "string" } },
      },
    },
  ])(
    "removes required recursively without mutating input ($label)",
    ({ input, expected }) => {
      const snapshot = structuredClone(input);
      expect(toPartialJSONSchema(input)).toStrictEqual(expected);
      expect(input).toEqual(snapshot);
    },
  );
});

describe("toToolsJSONSchema", () => {
  describe("filtering", () => {
    it.each([
      {
        label: "enabled tool with undefined type",
        tool: { description: "Default tool", parameters: EMPTY_PARAMS } as Tool,
        included: true,
      },
      {
        label: "disabled tool",
        tool: { disabled: true, parameters: EMPTY_PARAMS } as Tool,
        included: false,
      },
      {
        label: "backend tool",
        tool: { type: "backend" } as Tool,
        included: false,
      },
      {
        label: "frontend tool with execute",
        tool: {
          type: "frontend",
          parameters: EMPTY_PARAMS,
          execute: async () => {},
        } as Tool,
        included: true,
      },
      {
        label: "frontend tool without execute",
        tool: { type: "frontend", parameters: EMPTY_PARAMS } as Tool,
        included: false,
      },
      {
        label: "human tool",
        tool: { type: "human", parameters: EMPTY_PARAMS } as Tool,
        included: true,
      },
      {
        label: "frontend tool with backend-default parameters",
        tool: {
          type: "frontend",
          parameters: EMPTY_PARAMS,
          execute: async () => {},
          unstable_backendDefault: { parameters: true },
        } as Tool,
        included: false,
      },
      {
        label: "human tool with backend-default parameters",
        tool: {
          type: "human",
          parameters: EMPTY_PARAMS,
          unstable_backendDefault: { parameters: true },
        } as Tool,
        included: false,
      },
    ])("default filter handles $label", ({ tool, included }) => {
      const result = toToolsJSONSchema({ target: tool });
      if (included) {
        expect(result).toHaveProperty("target");
      } else {
        expect(result).not.toHaveProperty("target");
      }
    });

    it("respects a custom filter while still excluding missing or backend-default parameters", () => {
      const tools: Record<string, Tool> = {
        prefixed_disabled: {
          disabled: true,
          description: "Included via custom filter",
          parameters: EMPTY_PARAMS,
        },
        prefixed_backend: {
          type: "backend",
        },
        prefixed_backendDefault: {
          type: "frontend",
          description: "Excluded despite custom filter",
          parameters: EMPTY_PARAMS,
          execute: async () => {},
          unstable_backendDefault: { parameters: true },
        },
        other_tool: {
          description: "Filtered out by name",
          parameters: EMPTY_PARAMS,
        },
      };

      const result = toToolsJSONSchema(tools, {
        filter: (name, tool) =>
          name.startsWith("prefixed_") &&
          (tool.type === "backend" || tool.description !== undefined),
      });

      expect(Object.keys(result)).toEqual(["prefixed_disabled"]);
    });
  });

  describe("output format", () => {
    it.each([
      {
        label: "includes description and providerOptions when present",
        tool: {
          description: "This is my tool",
          parameters: EMPTY_PARAMS,
          providerOptions: { anthropic: { deferLoading: true } },
        } as Tool,
        expected: {
          description: "This is my tool",
          parameters: EMPTY_PARAMS,
          providerOptions: { anthropic: { deferLoading: true } },
        },
      },
      {
        label: "omits description and providerOptions when absent",
        tool: { parameters: EMPTY_PARAMS } as Tool,
        expected: { parameters: EMPTY_PARAMS },
      },
      {
        label: "omits description when empty string",
        tool: { description: "", parameters: EMPTY_PARAMS } as Tool,
        expected: { parameters: EMPTY_PARAMS },
      },
    ])("$label", ({ tool, expected }) => {
      const result = toToolsJSONSchema({ myTool: tool });
      expect(result.myTool).toStrictEqual(expected);
    });

    it("converts Standard Schema parameters and preserves non-draft-07 plain schemas", () => {
      const standardParams = makeStandardSchema({
        input: () => ({
          type: "object",
          properties: { converted: { type: "boolean" } },
        }),
      });
      const remoteParams: JSONSchema7 = {
        $schema: DRAFT_2020_12,
        type: "object",
        properties: { query: { type: "string" } },
      };

      const result = toToolsJSONSchema({
        local: { description: "Local", parameters: standardParams },
        remote: { parameters: remoteParams },
      });

      expect(result).toEqual({
        local: {
          description: "Local",
          parameters: {
            type: "object",
            properties: { converted: { type: "boolean" } },
          },
        },
        remote: {
          parameters: remoteParams,
        },
      });
    });
  });

  describe("stable ordering", () => {
    it("emits tool names alphabetically with byte-identical JSON regardless of insertion order", () => {
      const a: Record<string, Tool> = {
        zebra: { parameters: EMPTY_PARAMS },
        apple: { parameters: EMPTY_PARAMS },
        mango: { parameters: EMPTY_PARAMS },
      };
      const b: Record<string, Tool> = {
        apple: { parameters: EMPTY_PARAMS },
        mango: { parameters: EMPTY_PARAMS },
        zebra: { parameters: EMPTY_PARAMS },
      };

      const resultA = toToolsJSONSchema(a);
      expect(Object.keys(resultA)).toEqual(["apple", "mango", "zebra"]);
      expect(JSON.stringify(resultA)).toBe(
        JSON.stringify(toToolsJSONSchema(b)),
      );
    });
  });

  describe("edge cases", () => {
    it.each([
      { label: "undefined tools", tools: undefined },
      { label: "empty tools record", tools: {} },
      {
        label: "all tools filtered out",
        tools: {
          disabled1: { disabled: true, parameters: EMPTY_PARAMS },
          disabled2: { disabled: true, parameters: EMPTY_PARAMS },
        } as Record<string, Tool>,
      },
    ])("returns empty object for $label", ({ tools }) => {
      expect(toToolsJSONSchema(tools)).toEqual({});
    });
  });
});
