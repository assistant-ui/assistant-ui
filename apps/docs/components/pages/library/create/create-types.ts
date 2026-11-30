import type { BuilderConfig } from "@/components/pages/playground/types";

export type CreateTemplate = {
  name: string;
  title: string;
  description: string;
};

export type CreateComponent = {
  name: string;
  title: string;
};

export type CreateComponentGroup = {
  name: string;
  items: CreateComponent[];
};

export type CreateState = {
  template: string;
  config: BuilderConfig;
  add: string[];
};

export const DEFAULT_TEMPLATE = "default";
