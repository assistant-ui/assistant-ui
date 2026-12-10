"use client";

import {
  ImageGallery,
  type GalleryImage,
} from "@/components/assistant-ui/elements/image-gallery";
import { ImageGeneration } from "@/components/assistant-ui/elements/image-generation";
import {
  ImageFilename,
  ImagePreview,
  ImageRoot,
} from "@/components/assistant-ui/elements/image";
import { OpenAILogo } from "@/components/assistant-ui/elements/logos";
import { cn } from "@/lib/utils";
import {
  card,
  PromptCard,
  promptLength,
  revealed,
  TYPE_STEP,
  useSceneClock,
  type PromptPart,
} from "./stage";

const IMAGES_PROMPT: PromptPart[] = [
  "Ask ",
  {
    name: "GPT Image",
    icon: <OpenAILogo className="size-full" />,
    color: "currentColor",
  },
  " to shoot our four spring products on soft color backdrops.",
];

const SPRING_SET: readonly GalleryImage[] = [
  {
    id: "tea",
    src: "/blocks/images/packaging.webp",
    alt: "A kraft paper box of Fern loose leaf tea on a peach backdrop",
  },
  {
    id: "soap",
    src: "/blocks/images/product.webp",
    alt: "A ribbed glass bottle of hand soap with a brass pump on a pale pink set",
  },
  {
    id: "tote",
    src: "/blocks/images/merch.webp",
    alt: "A white tote bag printed with an octopus juggling oranges, against a blue wall",
  },
  {
    id: "soda",
    src: "/blocks/images/ad.webp",
    alt: "A hand holding an orange sparkling drink can against a hot pink backdrop",
  },
];

/** Image Generation resolving into an Image in back; an Image Gallery of the set and the Composer in front. */
export function ImagesScene() {
  const sendAt = 400 + promptLength(IMAGES_PROMPT) * TYPE_STEP + 300;
  const heroAt = sendAt + 300;
  const heroDone = heroAt + 2400;
  const galleryAt = heroDone + 500;
  const galleryEnd = galleryAt + SPRING_SET.length * 350;
  const t = useSceneClock(galleryEnd + 300);
  const shown = Math.min(
    SPRING_SET.length,
    revealed(t, galleryAt, 350, SPRING_SET.length) + 1,
  );
  const hero = SPRING_SET[0];

  return (
    <>
      {t >= heroAt && hero ? (
        <div
          className={cn(
            card,
            "fade-in slide-in-from-bottom-2 animate-in absolute top-4 left-4 w-[58%] rounded-(--radius-thread) p-2 duration-300",
          )}
        >
          {t < heroDone ? (
            <ImageGeneration
              className="w-full"
              prompt="Fern tea box on a peach backdrop"
              generating
            />
          ) : (
            <ImageRoot variant="ghost" size="full" className="rounded-none">
              <ImagePreview
                containerClassName="overflow-hidden rounded-2xl"
                className="fade-in animate-in duration-700"
                src={hero.src}
                alt={hero.alt}
                ratio="1:1"
                fit="cover"
              />
              <ImageFilename className="px-0.5 pt-2.5 pb-0.5">
                fern-tea-box.webp · 1024 × 1280
              </ImageFilename>
            </ImageRoot>
          )}
        </div>
      ) : null}
      {t >= galleryAt ? (
        <div
          className={cn(
            card,
            "fade-in slide-in-from-bottom-2 animate-in absolute top-8 right-4 flex w-[42%] flex-col gap-2 rounded-(--radius-thread) p-2 duration-300",
          )}
        >
          <div className="flex items-baseline justify-between gap-2 px-1 pt-0.5 text-[12px]">
            <span className="truncate font-medium">Spring set</span>
            <span className="text-muted-foreground shrink-0 tabular-nums">
              {`${shown} of ${SPRING_SET.length}`}
            </span>
          </div>
          <div inert>
            <ImageGallery
              className="max-w-none"
              images={SPRING_SET.slice(0, shown)}
              maxVisible={SPRING_SET.length}
            />
          </div>
        </div>
      ) : null}
      <PromptCard
        className="absolute right-4 bottom-4 w-[15.5rem]"
        parts={IMAGES_PROMPT}
        t={t}
        typeFrom={400}
        sendAt={sendAt}
        busyUntil={galleryEnd}
      />
    </>
  );
}
