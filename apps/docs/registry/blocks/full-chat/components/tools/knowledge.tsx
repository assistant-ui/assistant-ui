"use client";

import {
  ActionBarPrimitive,
  useAui,
  type ToolCallMessagePartComponent,
  type ToolCallMessagePartProps,
} from "@assistant-ui/react";
import { useEffect, useState, type ReactNode } from "react";
import {
  ConfidenceMarker,
  type ConfidenceClaim,
} from "@/components/assistant-ui/elements/confidence-marker";
import { DocumentReference } from "@/components/assistant-ui/elements/document-reference";
import {
  GeoMap,
  type GeoMapPlace,
} from "@/components/assistant-ui/elements/geo-map";
import {
  ImageGallery,
  type GalleryImage,
} from "@/components/assistant-ui/elements/image-gallery";
import { Image } from "@/components/assistant-ui/elements/image";
import { ImageGeneration } from "@/components/assistant-ui/elements/image-generation";
import {
  Citation,
  InlineCitation,
} from "@/components/assistant-ui/elements/inline-citation";
import { LinkPreview } from "@/components/assistant-ui/elements/link-preview";
import { GenerationLoader } from "@/components/assistant-ui/elements/loading-state";
import {
  MapAnswer,
  type MapPin,
} from "@/components/assistant-ui/elements/map-answer";
import {
  MemoryChips,
  type MemoryChip,
} from "@/components/assistant-ui/elements/memory-chips";
import {
  ResearchReport,
  type ReportSection,
} from "@/components/assistant-ui/elements/research-report";
import {
  RetrievalChunks,
  type RetrievalChunk,
} from "@/components/assistant-ui/elements/retrieval-chunks";
import { Sources } from "@/components/assistant-ui/elements/sources";
import { WebSearch } from "@/components/assistant-ui/elements/web-search";
import {
  list,
  num,
  obj,
  oneOf,
  sources,
  str,
  strings,
  type SourceData,
} from "./knowledge/parse";
import { FailedTool } from "./tool-use/shared";

type Props = ToolCallMessagePartProps<unknown, unknown>;

const isRunning = ({ result, status }: Props) =>
  result === undefined && status.type === "running";

/** Counts up once per `ms` while `active`. */
function useTick(active: boolean, ms = 120) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => setTick((value) => value + 1), ms);
    return () => clearInterval(timer);
  }, [active, ms]);
  return tick;
}

/** Reveals `total` items one at a time once they exist. */
function useReveal(total: number, ms = 160) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= total) return undefined;
    const timer = setTimeout(() => setShown((value) => value + 1), ms);
    return () => clearTimeout(timer);
  }, [shown, total, ms]);
  return Math.min(shown, total);
}

function Loader({ label }: { label: string }) {
  const tick = useTick(true);
  return (
    <GenerationLoader label={label} tick={tick} className="items-start py-2" />
  );
}

function SourceList({ items }: { items: readonly SourceData[] }) {
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;
  return (
    <Sources sources={items} open={open} onOpenChange={setOpen} layout="list" />
  );
}

const WebSearchTool = (props: Props) => {
  const query = str(obj(props.args)["query"]) ?? "";
  const results = sources(obj(props.result)["results"]).map((source) => ({
    title: source.title,
    domain: source.domain ?? "",
  }));
  const visible = useReveal(results.length);
  return (
    <WebSearch
      query={query}
      results={results}
      visibleResults={visible}
      searching={isRunning(props)}
      cycle={0}
    />
  );
};

function withCitations(
  text: string,
  items: readonly SourceData[],
  key: string,
) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(/\s*\[(\d+)\]/g)) {
    const index = Number(match[1]) - 1;
    const source = items[index];
    if (!source) continue;
    parts.push(text.slice(last, match.index));
    parts.push(
      <Citation
        key={`${key}-${match.index}`}
        index={index}
        source={{ ...source, snippet: source.snippet ?? "" }}
      />,
    );
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}

const CiteAnswerTool = (props: Props) => {
  const args = obj(props.args);
  const paragraphs = strings(args["paragraphs"]);
  const items = sources(args["sources"]);
  return (
    <div className="flex flex-col gap-3">
      {paragraphs.map((paragraph, index) => (
        <InlineCitation key={index} className="max-w-none">
          {withCitations(paragraph, items, String(index))}
        </InlineCitation>
      ))}
      <SourceList items={items} />
    </div>
  );
};

const SECTION_MS = 1100;

const ResearchReportTool = (props: Props) => {
  const args = obj(props.args);
  const result = obj(props.result);
  const running = isRunning(props);
  const tick = useTick(running, SECTION_MS);
  const done = props.result !== undefined;
  const written = new Map(
    list(result["sections"]).map((section) => [str(section["id"]), section]),
  );
  const sections: ReportSection[] = list(args["sections"]).flatMap(
    (section, index) => {
      const id = str(section["id"]);
      const heading = str(section["heading"]);
      if (!id || !heading) return [];
      const output = written.get(id);
      const preview = str(output?.["preview"]);
      return [
        {
          id,
          heading,
          state:
            done || index < tick
              ? "done"
              : running && index === tick
                ? "writing"
                : "pending",
          sources: num(output?.["sources"]) ?? (index < tick ? 3 : 0),
          ...(preview ? { preview } : {}),
        },
      ];
    },
  );
  return (
    <div className="flex flex-col gap-3">
      <ResearchReport
        title={str(args["title"]) ?? "Research report"}
        sections={sections}
        sourcesRead={
          num(result["sourcesRead"]) ?? Math.min(tick, sections.length) * 3
        }
      />
      <SourceList items={sources(result["sources"])} />
    </div>
  );
};

const SearchDocumentsTool = (props: Props) => {
  const chunks: RetrievalChunk[] = list(obj(props.result)["chunks"]).flatMap(
    (chunk, index) => {
      const text = str(chunk["text"]);
      if (!text) return [];
      return [
        {
          id: str(chunk["id"]) ?? String(index),
          source: str(chunk["source"]) ?? "Document",
          locator: str(chunk["locator"]) ?? "",
          score: num(chunk["score"]) ?? 0,
          text,
        },
      ];
    },
  );
  const visible = useReveal(chunks.length, 220);
  return (
    <RetrievalChunks
      query={str(obj(props.args)["query"]) ?? ""}
      chunks={chunks}
      visibleCount={visible}
      searching={isRunning(props)}
    />
  );
};

const QuoteDocumentTool = (props: Props) => {
  const result = obj(props.result);
  const anchors = list(result["anchors"]).flatMap((anchor) => {
    const page = num(anchor["page"]);
    const quote = str(anchor["quote"]);
    return page !== undefined && quote ? [{ page, quote }] : [];
  });
  const [activePage, setActivePage] = useState<number | undefined>(undefined);
  if (props.result === undefined) {
    return (
      <Loader
        label={`Reading ${str(obj(props.args)["document"]) ?? "the document"}`}
      />
    );
  }
  return (
    <DocumentReference
      title={str(result["title"]) ?? "Document"}
      pages={num(result["pages"]) ?? 0}
      anchors={anchors}
      activePage={activePage ?? anchors[0]?.page ?? 1}
      onJump={setActivePage}
    />
  );
};

const AGAIN = "Make another version of that image.";

const GenerateImageTool = (props: Props) => {
  const aui = useAui();
  const prompt = str(obj(props.args)["prompt"]) ?? "";
  if (props.isError)
    return (
      <FailedTool
        name="generate_image"
        target={prompt || "picture"}
        result={props.result}
      />
    );
  const src = str(obj(props.result)["src"]);
  if (src) {
    const alt = prompt || "The picture that was made";
    return (
      <div className="flex flex-col items-start gap-1">
        <Image.Root size="lg" className="rounded-2xl">
          <Image.Zoom src={src} alt={alt}>
            <Image.Preview
              src={src}
              alt={alt}
              className="max-h-[60dvh] w-auto max-w-full"
            />
          </Image.Zoom>
        </Image.Root>
        <ActionBarPrimitive.Root hideWhenRunning>
          <Image.Actions
            part={{ type: "image", image: src }}
            onRegenerate={() => aui.thread().append(AGAIN)}
            className="p-0"
          />
        </ActionBarPrimitive.Root>
      </div>
    );
  }
  const done = props.result !== undefined;
  return (
    <ImageGeneration
      prompt={prompt}
      generating={!done && props.status.type === "running"}
      {...(done ? { onRegenerate: () => aui.thread().append(AGAIN) } : {})}
    />
  );
};

const GenerateVariationsTool = (props: Props) => {
  const images: GalleryImage[] = list(obj(props.result)["images"]).flatMap(
    (image, index) => {
      const src = str(image["src"]);
      if (!src) return [];
      return [
        {
          id: str(image["id"]) ?? String(index),
          src,
          alt: str(image["alt"]) ?? "Generated image",
          caption: str(image["caption"]),
        },
      ];
    },
  );
  if (props.result === undefined) {
    const count = num(obj(props.args)["count"]);
    return (
      <Loader
        label={count ? `Making ${count} variations` : "Making variations"}
      />
    );
  }
  return <ImageGallery images={images} />;
};

const RememberTool = (props: Props) => {
  const [forgotten, setForgotten] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const chips: MemoryChip[] = list(obj(props.args)["facts"]).flatMap(
    (fact, index) => {
      const text = str(fact["text"]);
      const id = `${index}-${text}`;
      if (!text || forgotten.has(id)) return [];
      return [
        {
          id,
          text,
          change:
            oneOf(fact["change"], ["added", "updated", "existing"]) ?? "added",
        },
      ];
    },
  );
  return (
    <MemoryChips
      chips={chips}
      {...(props.result !== undefined
        ? {
            onForget: (id: string) =>
              setForgotten((set) => new Set(set).add(id)),
          }
        : {})}
    />
  );
};

function placesOf(value: unknown) {
  return list(value).flatMap((place, index) => {
    const lat = num(place["lat"]);
    const lng = num(place["lng"]);
    const label = str(place["label"]);
    if (lat === undefined || lng === undefined || !label) return [];
    return [{ id: str(place["id"]) ?? String(index), label, lat, lng, place }];
  });
}

const ShowPlacesTool = (props: Props) => {
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const places: GeoMapPlace[] = placesOf(obj(props.args)["places"]).map(
    ({ place, ...rest }) => ({
      ...rest,
      description: str(place["description"]),
    }),
  );
  if (places.length === 0) return <Loader label="Finding places" />;
  return (
    <GeoMap
      places={places}
      selectedId={selectedId ?? places[0]?.id}
      onSelect={setSelectedId}
      className="max-w-md"
    />
  );
};

/** Fits coordinates into the 12–88% box the schematic map draws in. */
function project(values: readonly number[], value: number, flip: boolean) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max - min < 1e-9) return 50;
  const share = (value - min) / (max - min);
  return 12 + (flip ? 1 - share : share) * 76;
}

const ShowRouteTool = (props: Props) => {
  const stops = placesOf(obj(props.args)["stops"]);
  const [activeId, setActiveId] = useState<string | undefined>(undefined);
  const lats = stops.map((stop) => stop.lat);
  const lngs = stops.map((stop) => stop.lng);
  const pins: MapPin[] = stops.map((stop) => ({
    id: stop.id,
    label: stop.label,
    detail: str(stop.place["detail"]) ?? "",
    x: project(lngs, stop.lng, false),
    y: project(lats, stop.lat, true),
  }));
  if (pins.length === 0) return <Loader label="Planning the route" />;
  return (
    <MapAnswer
      pins={pins}
      activeId={activeId ?? pins[0]?.id ?? ""}
      route
      onSelect={setActiveId}
    />
  );
};

const MarkConfidenceTool = (props: Props) => {
  const [hoveredId, setHoveredId] = useState("");
  const claims: ConfidenceClaim[] = list(obj(props.args)["claims"]).flatMap(
    (claim, index) => {
      const text = str(claim["text"]);
      const confidence = oneOf(claim["confidence"], [
        "grounded",
        "inferred",
        "uncertain",
      ]);
      if (!text || !confidence) return [];
      return [
        {
          id: str(claim["id"]) ?? String(index),
          text,
          confidence,
          basis: str(claim["basis"]) ?? "",
        },
      ];
    },
  );
  return (
    <ConfidenceMarker
      claims={claims}
      hoveredId={hoveredId}
      onHover={setHoveredId}
    />
  );
};

const PreviewLinksTool = (props: Props) => {
  const fetched = list(obj(props.result)["previews"]);
  const urls = strings(obj(props.args)["urls"]);
  const previews =
    fetched.length > 0
      ? fetched.flatMap((preview) => {
          const href = str(preview["href"]);
          return href ? [{ href, preview }] : [];
        })
      : urls.map((href) => ({ href, preview: {} as Record<string, unknown> }));
  return (
    <div className="flex flex-col gap-2">
      {previews.map(({ href, preview }) => {
        const image = str(preview["image"]);
        return (
          <LinkPreview
            key={href}
            href={href}
            title={str(preview["title"])}
            description={str(preview["description"])}
            siteName={str(preview["siteName"])}
            image={image}
            imageAlt={str(preview["imageAlt"])}
            layout={image ? "card" : "compact"}
          />
        );
      })}
    </div>
  );
};

export const knowledgeToolUIs: Record<string, ToolCallMessagePartComponent> = {
  web_search: WebSearchTool,
  cite_answer: CiteAnswerTool,
  research_report: ResearchReportTool,
  search_documents: SearchDocumentsTool,
  quote_document: QuoteDocumentTool,
  generate_image: GenerateImageTool,
  generate_variations: GenerateVariationsTool,
  remember: RememberTool,
  show_places: ShowPlacesTool,
  show_route: ShowRouteTool,
  mark_confidence: MarkConfidenceTool,
  preview_links: PreviewLinksTool,
};
