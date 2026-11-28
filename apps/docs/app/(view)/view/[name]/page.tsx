import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRegistryEntries, getRegistryExample } from "@/lib/registry";
import { ComponentPreview } from "./component-preview";

export function generateStaticParams() {
  return getRegistryEntries((item) => item.type === "registry:example").map(
    (item) => ({ name: item.name }),
  );
}

export async function generateMetadata(props: {
  params: Promise<{ name: string }>;
}): Promise<Metadata> {
  const { name } = await props.params;
  const example = getRegistryExample(name);
  return example?.title ? { title: example.title } : {};
}

export default async function ViewPage(props: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await props.params;
  const example = getRegistryExample(name);
  if (!example) notFound();

  return (
    <ComponentPreview
      name={example.name}
      replay={example.meta?.replay === true}
      wide={example.meta?.wide === true}
    />
  );
}
