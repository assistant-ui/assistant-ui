import { strToU8, zipSync } from "fflate";
import { cacheLife } from "next/cache";
import type { NextRequest } from "next/server";
import { getSkills } from "@/lib/agent-skills";
import { getLibraryItem, getLibraryItemFiles } from "@/lib/registry";

type Context = { params: Promise<{ section: string; name: string }> };

async function getFiles(section: string, name: string) {
  "use cache";
  cacheLife("max");
  if (section !== "skills") return null;
  const item = await getLibraryItem(section, name);
  if (!item) return null;
  return (await getLibraryItemFiles(item))?.files ?? null;
}

export async function GET(_req: NextRequest, context: Context) {
  const { section, name } = await context.params;
  const files = await getFiles(section, name);
  if (!files) return new Response("Not found", { status: 404 });
  const zip = zipSync(
    Object.fromEntries(
      files.map((file) => [file.target, strToU8(file.content)]),
    ),
  );
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${name}.zip"`,
    },
  });
}

export function generateStaticParams() {
  return getSkills().map((skill) => ({ section: "skills", name: skill.name }));
}
