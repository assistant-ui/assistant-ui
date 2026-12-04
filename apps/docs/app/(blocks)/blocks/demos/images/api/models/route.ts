import { unstable_cache } from "@farm.js/core/cache";
export const dynamic = "force-dynamic";

const API = "https://api.modelpedia.dev/v1";
const PAGE = 500;

type Listed = {
  id: string;
  name: string;
  provider: string;
  status?: string;
  model_type?: string;
  modalities?: { output?: string[] };
};

type Page<T> = { data: T; meta: { total: number } };

export type ImageModel = {
  /** The provider and the model's id there, as `provider/id`. */
  id: string;
  name: string;
  provider: string;
};

async function read<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Modelpedia answered ${response.status}.`);
  return response.json() as Promise<T>;
}

const makesImages = (model: Listed) => {
  if (model.status === "deprecated" || model.id.includes("video")) return false;
  const output = model.modalities?.output;
  if (!output) return model.model_type === "image";
  return (
    output.includes("image") &&
    !output.includes("video") &&
    (model.model_type === "image" || model.model_type === "chat")
  );
};

/* Modelpedia has no filter for what a model makes, so the whole list is read once a day and the image makers kept. */
const imageModels = unstable_cache(
  async function imageModels(): Promise<ImageModel[]> {
    const page = (offset: number) =>
      read<Page<Listed[]>>(`/models?limit=${PAGE}&offset=${offset}`);
    const [providers, first] = await Promise.all([
      // Provider names are only labels; without them the list shows the provider ids.
      read<{ data: { id: string; name: string }[] }>("/providers").catch(
        () => ({
          data: [],
        }),
      ),
      page(0),
    ]);
    const rest = await Promise.all(
      Array.from(
        { length: Math.max(0, Math.ceil(first.meta.total / PAGE) - 1) },
        (_, index) => page((index + 1) * PAGE),
      ),
    );
    const names = new Map(
      providers.data.map((entry) => [entry.id, entry.name]),
    );

    return [first, ...rest]
      .flatMap((entry) => entry.data)
      .filter(makesImages)
      .map((model) => ({
        id: `${model.provider}/${model.id}`,
        name: model.name,
        provider: names.get(model.provider) ?? model.provider,
      }));
  },
  ["app/(blocks)/blocks/demos/images/api/models/route.ts#imageModels"],
  { revalidate: 86400 },
);

export async function GET() {
  try {
    return Response.json({ models: await imageModels() });
  } catch (error) {
    console.error("[blocks/images/api/models]", error);
    return new Response("The list of image models could not be read.", {
      status: 502,
    });
  }
}
