import { notFound } from "next/navigation";
import { ArticleAssistantExample } from "@/components/pages/examples/article-assistant";
import { getAppOSExampleSrc } from "@/lib/appos-examples";
import { getLiveExampleNames } from "@/lib/registry";

export async function generateStaticParams() {
  return (await getLiveExampleNames()).map((name) => ({ name }));
}

/** An example app packed for appOS, running on its own for the Library to frame. */
export default async function ExampleView(props: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await props.params;
  const src = getAppOSExampleSrc(name);
  if (!src) notFound();

  return <ArticleAssistantExample src={src} />;
}
