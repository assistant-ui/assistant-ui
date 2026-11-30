/** A picture in a light and a dark version. */
export type Themed = { light: string; dark: string };

/** Screenshots on a desktop and a phone, before and after a reply. */
export type Screenshots = {
  desktop: { empty: Themed; conversation: Themed };
  phone: { empty: Themed; conversation: Themed };
};

/** A screen recording: `video` is full size, `preview` is sized for a card, `poster` is its last frame. */
export type Recording = { video: Themed; preview: Themed; poster: Themed };

export type ExampleMedia = {
  screenshots?: Screenshots;
  recording?: Recording;
  /** An older single picture from the examples page. */
  still?: string;
};

const BASE = "/screenshot/examples";

const themed = (name: string, file: string): Themed => ({
  light: `${BASE}/${name}/${file}-light.png`,
  dark: `${BASE}/${name}/${file}-dark.png`,
});

const screenshots = (name: string): Screenshots => ({
  desktop: {
    empty: themed(name, "desktop-empty"),
    conversation: themed(name, "desktop-conversation"),
  },
  phone: {
    empty: themed(name, "phone-empty"),
    conversation: themed(name, "phone-conversation"),
  },
});

const recording = (name: string): Recording => ({
  video: {
    light: `${BASE}/${name}/recording-light.mp4`,
    dark: `${BASE}/${name}/recording-dark.mp4`,
  },
  preview: {
    light: `${BASE}/${name}/recording-light-card.mp4`,
    dark: `${BASE}/${name}/recording-dark-card.mp4`,
  },
  poster: themed(name, "recording"),
});

/** Pictures and recordings of the templates and examples, keyed by their folder. */
export const exampleMedia: Record<string, ExampleMedia> = {
  cloud: { screenshots: screenshots("cloud") },
  default: {
    screenshots: screenshots("default"),
    recording: recording("default"),
  },
  langchain: { still: "/screenshot/chat-langchain.png" },
  minimal: { screenshots: screenshots("minimal") },
  "recipe-chat-history": { recording: recording("recipe-chat-history") },
  "with-article-assistant": { still: `${BASE}/article-assistant.png` },
  "with-artifacts": {
    screenshots: screenshots("with-artifacts"),
    recording: recording("with-artifacts"),
    still: `${BASE}/artifacts.png`,
  },
  "with-chain-of-thought": {
    screenshots: screenshots("with-chain-of-thought"),
  },
  "with-custom-thread-list": {
    screenshots: screenshots("with-custom-thread-list"),
  },
  "with-expo": { still: `${BASE}/expo.png` },
  "with-ffmpeg": { screenshots: screenshots("with-ffmpeg") },
  "with-generative-ui": { still: `${BASE}/generative-ui.png` },
  "with-interactables": {
    screenshots: screenshots("with-interactables"),
    recording: recording("with-interactables"),
    still: `${BASE}/interactables.png`,
  },
  "with-react-hook-form": {
    screenshots: screenshots("with-react-hook-form"),
    still: `${BASE}/form-demo.png`,
  },
};

/** What the Library shows for an example: a still in each theme, and its recording when there is one. */
export type ExamplePicture = {
  still: Themed;
  recording?: Pick<Recording, "video" | "preview">;
};

/** The recording over its last frame, else the conversation screenshot, else the older still. */
export const examplePicture = (name: string): ExamplePicture | undefined => {
  const media = exampleMedia[name];
  if (media?.recording) {
    const { video, preview, poster } = media.recording;
    return { still: poster, recording: { video, preview } };
  }
  if (media?.screenshots)
    return { still: media.screenshots.desktop.conversation };
  if (media?.still) return { still: { light: media.still, dark: media.still } };
  return undefined;
};
