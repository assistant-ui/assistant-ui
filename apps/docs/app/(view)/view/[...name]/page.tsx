import { notFound } from "@farm.js/core/navigation";
import { getLibraryDemos } from "@/lib/registry";
import { routeSegments } from "@/lib/route-segments";
import { ComponentPreview } from "./component-preview";

export async function generateStaticParams() {
  return (await getLibraryDemos()).map((demo) => ({
    name: demo.name.split("/"),
  }));
}

export default async function ViewPage(props: {
  params: Promise<{ name: string | string[] }>;
}) {
  const name = routeSegments((await props.params).name).join("/");
  const demo = (await getLibraryDemos()).find((entry) => entry.name === name);
  if (!demo) notFound();

  return (
    <ComponentPreview name={demo.name} replay={demo.replay} wide={demo.wide} />
  );
}
