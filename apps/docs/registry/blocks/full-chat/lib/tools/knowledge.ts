import { tool } from "ai";
import { z } from "zod";
import { IMAGES } from "../images";
import { pictureTool } from "./make-picture";
import type { Scenario, ToolFamily } from "./types";

const shown = async () => ({ shown: true });

const placeSchema = z.object({
  id: z.string().describe("Short kebab-case id"),
  label: z.string().describe("Place name"),
  description: z.string().optional().describe("One line on why it is here"),
  lat: z.number().describe("Latitude in decimal degrees"),
  lng: z.number().describe("Longitude in decimal degrees"),
});

const liveTools = {
  show_places: tool({
    description:
      "Show places on an interactive map. Use for recommendations of areas, sights or venues whose coordinates you know well.",
    inputSchema: z.object({
      places: z.array(placeSchema).min(1).max(8),
    }),
    execute: shown,
  }),
  show_route: tool({
    description:
      "Show an ordered walking or driving route as a small schematic map with a list of stops.",
    inputSchema: z.object({
      stops: z
        .array(
          z.object({
            id: z.string().describe("Short kebab-case id"),
            label: z.string().describe("Stop name"),
            detail: z
              .string()
              .describe("Short detail, such as a time or walking minutes"),
            lat: z.number(),
            lng: z.number(),
          }),
        )
        .min(2)
        .max(8),
    }),
    execute: shown,
  }),
  mark_confidence: tool({
    description:
      "Restate your own claims, each marked with how sure you are. Use when the person asks how certain you are.",
    inputSchema: z.object({
      claims: z
        .array(
          z.object({
            id: z.string(),
            text: z.string().describe("One sentence claim"),
            confidence: z
              .enum(["grounded", "inferred", "uncertain"])
              .describe(
                "grounded: well documented; inferred: reasoned from other facts; uncertain: you can't verify it",
              ),
            basis: z.string().describe("A few words on why"),
          }),
        )
        .min(1)
        .max(8),
    }),
    execute: shown,
  }),
  remember: tool({
    description:
      "Save facts the person asked you to remember, and show what you already know about them.",
    inputSchema: z.object({
      facts: z
        .array(
          z.object({
            text: z.string().describe("A short fact, a few words"),
            change: z
              .enum(["added", "updated", "existing"])
              .describe(
                "added: new now; updated: replaces an old fact; existing: known before",
              ),
          }),
        )
        .min(1)
        .max(10),
    }),
    execute: shown,
  }),
  generate_image: pictureTool(),
};

const CAFFEINE_SOURCES = [
  {
    title: "Spilling the beans: how much caffeine is too much?",
    url: "https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much",
    domain: "fda.gov",
    snippet:
      "For healthy adults, the FDA has cited 400 milligrams a day as an amount not generally associated with dangerous, negative effects.",
    publishedAt: "2023-09-07",
  },
  {
    title: "Scientific opinion on the safety of caffeine",
    url: "https://www.efsa.europa.eu/en/efsajournal/pub/4102",
    domain: "efsa.europa.eu",
    snippet:
      "Single doses of up to 200 mg, and habitual intakes up to 400 mg per day, do not give rise to safety concerns for healthy adults.",
    publishedAt: "2015-05-27",
  },
  {
    title: "Caffeine: how much is too much?",
    url: "https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/in-depth/caffeine/art-20045678",
    domain: "mayoclinic.org",
    snippet:
      "Up to 400 mg a day appears safe for most adults. That's roughly four cups of brewed coffee or ten cans of cola.",
    publishedAt: "2024-03-19",
  },
  {
    title: "Foods to avoid in pregnancy",
    url: "https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/",
    domain: "nhs.uk",
    snippet:
      "Too much caffeine in pregnancy can increase the risk of miscarriage. Keep it under 200 mg a day.",
    publishedAt: "2023-11-14",
  },
];

const webSearch: Scenario = {
  id: "caffeine-search",
  title: "Search how much caffeine is safe",
  prompt: "How much caffeine is safe to have in a day?",
  command: "web-search",
  steps: [
    {
      kind: "think",
      title: "Looking for official limits",
      body: "Health agencies publish daily limits, so search for the FDA and EFSA figures rather than going from memory.",
    },
    {
      kind: "tool",
      tool: "web_search",
      input: { query: "safe daily caffeine limit adults" },
      runMs: 1600,
      output: { results: CAFFEINE_SOURCES },
    },
    {
      kind: "think",
      title: "Checking the sources agree",
      body: "FDA, EFSA and Mayo Clinic all land on 400 mg; EFSA adds a 200 mg single dose, and the NHS has a lower pregnancy limit.",
    },
    {
      kind: "tool",
      tool: "cite_answer",
      input: {
        paragraphs: [
          "For most healthy adults, up to 400 mg of caffeine a day is considered safe [1] [2]. That's about four cups of brewed coffee [3].",
          "It also matters how fast you take it: a single dose of up to 200 mg, roughly two espressos at once, is fine for most people [2].",
          "If you're pregnant, the advice is to stay under 200 mg a day [4].",
        ],
        sources: CAFFEINE_SOURCES,
      },
      runMs: 300,
      output: { shown: true },
    },
    {
      kind: "say",
      text: "All four sources point the same way. A quick guide to where the milligrams come from:\n\n• Brewed coffee: about 95 mg a cup\n• Espresso: about 65 mg a shot\n• Black tea: about 45 mg a cup\n• Cola: about 35 mg a can",
    },
  ],
  followUps: [
    "How long does caffeine stay in my system?",
    "Is decaf really caffeine-free?",
  ],
};

const research: Scenario = {
  id: "four-day-week-report",
  title: "Research the four-day week",
  prompt:
    "Put together a research brief on whether four-day work weeks actually work.",
  command: "research-report",
  steps: [
    {
      kind: "think",
      title: "Finding the main trials",
      body: "The two most cited are the UK pilot in 2022 and the Icelandic public-sector trials, so start there.",
    },
    {
      kind: "think",
      title: "Shaping the brief",
      body: "Cover productivity, wellbeing, which roles it suits, and what tends to go wrong.",
    },
    {
      kind: "tool",
      tool: "research_report",
      input: {
        title: "Do four-day work weeks work?",
        sections: [
          { id: "trials", heading: "The major trials" },
          { id: "output", heading: "Productivity and revenue" },
          { id: "wellbeing", heading: "Wellbeing and retention" },
          { id: "limits", heading: "Where it struggles" },
        ],
      },
      runMs: 5200,
      output: {
        sourcesRead: 14,
        sections: [
          {
            id: "trials",
            sources: 4,
            preview:
              "61 UK companies ran a six-month pilot in 2022; 56 kept the shorter week afterwards. Iceland's trials covered about 2,500 public workers.",
          },
          {
            id: "output",
            sources: 3,
            preview:
              "Revenue at UK pilot firms held steady, rising 1.4% on average over the trial, with most saying output was maintained.",
          },
          {
            id: "wellbeing",
            sources: 4,
            preview:
              "71% of UK participants reported less burnout, and staff departures fell 57% compared with the same period a year earlier.",
          },
          {
            id: "limits",
            sources: 3,
            preview:
              "Shift-based and customer-facing teams found it harder; results depend on cutting meetings, not compressing five days into four.",
          },
        ],
        sources: [
          {
            title: "The results are in: the UK's four-day week pilot",
            url: "https://autonomy.work/portfolio/uk4dwpilotresults/",
            domain: "autonomy.work",
            snippet:
              "Findings from the world's largest four-day week trial, run with 61 organisations.",
            publishedAt: "2023-02-21",
          },
          {
            title: "Going public: Iceland's journey to a shorter working week",
            url: "https://autonomy.work/portfolio/icelandsww/",
            domain: "autonomy.work",
            snippet:
              "How trials in Reykjavík and national government led to shorter hours for most workers.",
            publishedAt: "2021-06-04",
          },
          {
            title: "Four-day week: firms in UK trial stick with it",
            domain: "bbc.co.uk",
            snippet:
              "Most of the companies that took part say they will continue with a shorter week.",
            publishedAt: "2023-02-21",
          },
        ],
      },
    },
    {
      kind: "say",
      text: "Short version: in the trials so far, it mostly works for office-based teams.\n\n• Output held up when companies cut meetings and low-value work first\n• The clearest wins are burnout and retention\n• It's harder for shift work, and the evidence is mostly from firms that volunteered, so expect some selection bias",
    },
  ],
  followUps: [
    "How would I pitch this to my manager?",
    "What about a nine-day fortnight?",
  ],
};

const LEASE = "Lease agreement – 14 Rua da Rosa.pdf";

const documents: Scenario = {
  id: "lease-early-exit",
  title: "Ask about ending a lease early",
  prompt: "In my lease, what happens if I move out before the year is up?",
  command: "document-reference",
  steps: [
    {
      kind: "think",
      title: "Searching the lease",
      body: "Look for the clauses on early termination, notice and the deposit.",
    },
    {
      kind: "tool",
      tool: "search_documents",
      input: { query: "early termination notice penalty deposit" },
      runMs: 1400,
      output: {
        chunks: [
          {
            id: "c1",
            source: LEASE,
            locator: "p. 4 · §7.2",
            score: 0.91,
            text: "The Tenant may terminate this Agreement after the first four months by giving the Landlord no less than 60 days' written notice.",
          },
          {
            id: "c2",
            source: LEASE,
            locator: "p. 4 · §7.3",
            score: 0.86,
            text: "Where notice is shorter than required, the Tenant shall pay rent for the shortfall of the notice period.",
          },
          {
            id: "c3",
            source: LEASE,
            locator: "p. 6 · §11.1",
            score: 0.74,
            text: "The deposit of €1,800 will be returned within 30 days of the end of the tenancy, less any amounts owed for damage or unpaid rent.",
          },
          {
            id: "c4",
            source: LEASE,
            locator: "p. 2 · §3.1",
            score: 0.58,
            text: "The term of this Agreement is twelve months, beginning on 1 March 2026.",
          },
        ],
      },
    },
    {
      kind: "tool",
      tool: "quote_document",
      input: { document: LEASE },
      runMs: 700,
      output: {
        title: LEASE,
        pages: 9,
        anchors: [
          {
            page: 4,
            quote:
              "The Tenant may terminate this Agreement after the first four months by giving the Landlord no less than 60 days' written notice.",
          },
          {
            page: 4,
            quote:
              "Where notice is shorter than required, the Tenant shall pay rent for the shortfall of the notice period.",
          },
          {
            page: 6,
            quote:
              "The deposit of €1,800 will be returned within 30 days of the end of the tenancy.",
          },
        ],
      },
    },
    {
      kind: "say",
      text: "You can leave early, as long as it's after the first four months.\n\n• Give 60 days' notice in writing\n• If you give less, you pay rent for the missing days\n• Your €1,800 deposit comes back within 30 days, minus anything owed\n\nThe lease started on 1 March, so the earliest you could hand in notice is 1 July.",
    },
  ],
  followUps: [
    "Draft the notice letter for me",
    "Can my landlord keep the deposit for repainting?",
  ],
};

const VARIATIONS = [
  {
    id: "dusk",
    src: IMAGES.rooftopsDusk,
    alt: "Rooftops under an orange dusk sky with a low sun",
    caption: "Dusk",
  },
  {
    id: "blue-hour",
    src: IMAGES.rooftopsBlueHour,
    alt: "Rooftops in blue evening light with lit windows",
    caption: "Blue hour",
  },
  {
    id: "pink",
    src: IMAGES.rooftopsPink,
    alt: "Rooftops against a soft pink sky",
    caption: "Pink sky",
  },
  {
    id: "night",
    src: IMAGES.rooftopsNight,
    alt: "Rooftops at night under a moon and stars",
    caption: "Night",
  },
];

const IMAGE_PROMPT =
  "Watercolor of Lisbon rooftops at dusk, a church tower against the sky";

const image: Scenario = {
  id: "rooftops-image",
  title: "Make an image of Lisbon rooftops",
  prompt:
    "Make me a watercolor of Lisbon rooftops at dusk, then show a few variations.",
  command: "image",
  steps: [
    {
      kind: "think",
      title: "Writing the prompt",
      body: "Warm dusk light, terracotta roofs, one church tower to anchor the skyline, soft watercolor edges.",
    },
    {
      kind: "tool",
      tool: "generate_image",
      input: { prompt: IMAGE_PROMPT, size: "1024x1024" },
      runMs: 3200,
      output: { width: 1024, height: 1024 },
    },
    {
      kind: "tool",
      tool: "generate_variations",
      input: { prompt: IMAGE_PROMPT, count: 4 },
      runMs: 2600,
      output: { images: VARIATIONS },
    },
    {
      kind: "say",
      text: "Here's the main image and four takes on the light: dusk, blue hour, a pink sky and night. Open any of them to see it larger and step through with the arrow keys.",
    },
  ],
  followUps: [
    "Make the night one wider, for a desktop wallpaper",
    "Try it as a pencil sketch",
  ],
};

const imageAgain: Scenario = {
  id: "rooftops-image-again",
  title: "Make another version of the image",
  prompt: "Make another version of that image.",
  steps: [
    {
      kind: "think",
      title: "Keeping the prompt",
      body: "Same subject and light, with a new seed so the composition changes.",
    },
    {
      kind: "tool",
      tool: "generate_image",
      input: { prompt: IMAGE_PROMPT, size: "1024x1024" },
      runMs: 3200,
      output: { width: 1024, height: 1024 },
    },
    { kind: "say", text: "Here's a fresh take with the same prompt." },
  ],
};

const pictureWithoutKey: Scenario = {
  id: "picture-without-key",
  title: "Make a picture without a key",
  prompt: "Make a picture: a paper boat on a pond",
  match: /^make a picture:/i,
  steps: [
    {
      kind: "tool",
      tool: "generate_image",
      input: {},
      runMs: 600,
      error:
        "Pictures come from OpenAI's image model, which isn't switched on here. Set OPENAI_API_KEY and set BLOCKS_LIVE_API to true in .env.local to make them.",
    },
    {
      kind: "say",
      text: "I couldn't make that picture: this app isn't connected to an image model. Once an OpenAI key is set, ask again and the picture shows up here and on the Images page.",
    },
  ],
};

const memory: Scenario = {
  id: "remember-diet",
  title: "Remember a diet",
  prompt: "Remember that I'm vegetarian and allergic to cashews.",
  command: "memory",
  steps: [
    {
      kind: "think",
      title: "Saving the facts",
      body: "Two things to keep: vegetarian, and a cashew allergy. Vegetarian replaces the older note that they avoid red meat.",
    },
    {
      kind: "tool",
      tool: "remember",
      input: {
        facts: [
          { text: "Vegetarian", change: "updated" },
          { text: "Allergic to cashews", change: "added" },
          { text: "Lives in Lisbon", change: "existing" },
          { text: "Cooks for two", change: "existing" },
        ],
      },
      runMs: 300,
      output: { shown: true },
    },
    {
      kind: "say",
      text: "Got it. I'll keep recipes vegetarian and leave out cashews, including cashew cream and cashew-based pestos. Tap the × on any of these if I should forget it.",
    },
  ],
  followUps: [
    "Suggest a dinner for tonight",
    "What else do you remember about me?",
  ],
};

const LISBON = [
  {
    id: "baixa",
    label: "Baixa",
    description: "Flat, central and walkable; easiest for a first visit",
    lat: 38.7115,
    lng: -9.1366,
  },
  {
    id: "chiado",
    label: "Chiado",
    description:
      "Cafés, bookshops and the metro, between Baixa and Bairro Alto",
    lat: 38.7105,
    lng: -9.1427,
  },
  {
    id: "alfama",
    label: "Alfama",
    description: "Old, hilly and quiet at night; fado bars and views",
    lat: 38.7118,
    lng: -9.13,
  },
  {
    id: "principe-real",
    label: "Príncipe Real",
    description: "Leafy and calmer, with good restaurants",
    lat: 38.7175,
    lng: -9.1488,
  },
  {
    id: "bairro-alto",
    label: "Bairro Alto",
    description: "Lively bars; loud until late on weekends",
    lat: 38.7134,
    lng: -9.1453,
  },
];

const map: Scenario = {
  id: "lisbon-stay",
  title: "Pick where to stay in Lisbon",
  prompt: "Where should I stay in Lisbon for a first visit?",
  command: "map",
  steps: [
    {
      kind: "think",
      title: "Weighing the neighbourhoods",
      body: "First-timers want to walk to the sights, but Lisbon is steep, so flat and central matters. Mention nightlife noise too.",
    },
    {
      kind: "tool",
      tool: "show_places",
      input: { places: LISBON },
      runMs: 300,
      output: { shown: true },
    },
    {
      kind: "say",
      text: "For a first visit I'd stay in Baixa or Chiado: you can walk to most sights, and the hills are gentler.\n\n• Alfama if you want charm and quiet evenings, and don't mind stairs\n• Príncipe Real for a calmer, local feel\n• Bairro Alto only if you plan to be out late; it's noisy on weekends",
    },
  ],
  followUps: [
    "Plan a walking day from Baixa",
    "Which is best for a day trip to Sintra?",
  ],
};

const route: Scenario = {
  id: "porto-walk",
  title: "Plan a walking day in Porto",
  prompt: "Plan me a walking route for a day in Porto.",
  command: "map-answer",
  steps: [
    {
      kind: "think",
      title: "Ordering the stops",
      body: "Start high near São Bento, work downhill to the river, then cross the bridge for the sunset view.",
    },
    {
      kind: "tool",
      tool: "show_route",
      input: {
        stops: [
          {
            id: "sao-bento",
            label: "São Bento Station",
            detail: "9:00",
            lat: 41.1456,
            lng: -8.6107,
          },
          {
            id: "clerigos",
            label: "Clérigos Tower",
            detail: "9:45",
            lat: 41.1458,
            lng: -8.6141,
          },
          {
            id: "lello",
            label: "Livraria Lello",
            detail: "10:45",
            lat: 41.1468,
            lng: -8.6149,
          },
          {
            id: "ribeira",
            label: "Ribeira",
            detail: "12:30",
            lat: 41.1408,
            lng: -8.6131,
          },
          {
            id: "bridge",
            label: "Dom Luís I Bridge",
            detail: "15:00",
            lat: 41.1399,
            lng: -8.6094,
          },
          {
            id: "serra",
            label: "Serra do Pilar viewpoint",
            detail: "17:30",
            lat: 41.1376,
            lng: -8.6087,
          },
        ],
      },
      runMs: 300,
      output: { shown: true },
    },
    {
      kind: "say",
      text: "About 4 km, mostly downhill until the bridge.\n\n• Book Livraria Lello online; the queue is long without a ticket\n• Have lunch in Ribeira by the river\n• Cross the bridge on the top deck and wait for sunset at Serra do Pilar",
    },
  ],
  followUps: ["Add a port wine cellar", "What if it rains?"],
};

const confidence: Scenario = {
  id: "eiffel-confidence",
  title: "Check how sure I am",
  prompt:
    "Tell me a few facts about the Eiffel Tower, and how sure you are of each.",
  command: "confidence",
  steps: [
    {
      kind: "think",
      title: "Sorting what I know",
      body: "The build dates and purpose are well documented. Visitor numbers change every year, and some popular figures are hard to check.",
    },
    {
      kind: "tool",
      tool: "mark_confidence",
      input: {
        claims: [
          {
            id: "built",
            text: "The Eiffel Tower was finished in March 1889 for the World's Fair.",
            confidence: "grounded",
            basis: "widely documented",
          },
          {
            id: "temporary",
            text: "It was meant to come down after 20 years.",
            confidence: "grounded",
            basis: "the original permit",
          },
          {
            id: "tallest",
            text: "It was the tallest structure in the world until 1930.",
            confidence: "grounded",
            basis: "the Chrysler Building passed it",
          },
          {
            id: "visitors",
            text: "About six to seven million people go up it each year.",
            confidence: "inferred",
            basis: "recent years vary",
          },
          {
            id: "summer",
            text: "It grows by up to 15 cm on hot summer days.",
            confidence: "inferred",
            basis: "thermal expansion of iron",
          },
          {
            id: "paint",
            text: "Each repaint uses around 60 tonnes of paint.",
            confidence: "uncertain",
            basis: "often repeated, not checked",
          },
        ],
      },
      runMs: 300,
      output: { shown: true },
    },
    {
      kind: "say",
      text: "Hover or tab through the sentences to see why I'm sure of each. Green is well documented, amber is reasoned from other facts, and red dotted is something I'd check before quoting.",
    },
  ],
  followUps: [
    "Where could I check the paint figure?",
    "Who actually designed it?",
  ],
};

const links: Scenario = {
  id: "heat-pump-links",
  title: "Preview two links",
  prompt:
    "What are these about? https://en.wikipedia.org/wiki/Heat_pump and https://energysavingtrust.org.uk/advice/in-depth-guide-to-heat-pumps/",
  command: "link-preview",
  steps: [
    {
      kind: "think",
      title: "Opening the links",
      body: "Fetch both pages and read their titles and summaries.",
    },
    {
      kind: "tool",
      tool: "preview_links",
      input: {
        urls: [
          "https://en.wikipedia.org/wiki/Heat_pump",
          "https://energysavingtrust.org.uk/advice/in-depth-guide-to-heat-pumps/",
        ],
      },
      runMs: 1200,
      output: {
        previews: [
          {
            href: "https://en.wikipedia.org/wiki/Heat_pump",
            title: "Heat pump",
            description:
              "A heat pump is a device that uses electric power to transfer heat from a colder place to a warmer place.",
            siteName: "Wikipedia",
            image: IMAGES.heatPump,
            imageAlt: "Diagram of an outdoor unit carrying heat into a house",
          },
          {
            href: "https://energysavingtrust.org.uk/advice/in-depth-guide-to-heat-pumps/",
            title: "In-depth guide to heat pumps",
            description:
              "How air source and ground source heat pumps work, what they cost to install and run, and whether one suits your home.",
            siteName: "Energy Saving Trust",
          },
        ],
      },
    },
    {
      kind: "say",
      text: "The first is the Wikipedia overview of how heat pumps work. The second is a practical buyer's guide from the Energy Saving Trust, covering costs, grants and which homes they suit. Start with the second if you're deciding whether to get one.",
    },
  ],
  followUps: [
    "Summarise the costs in the second one",
    "Air source or ground source?",
  ],
};

export const knowledgeFamily: ToolFamily = {
  id: "knowledge",
  label: "Knowledge",
  liveTools,
  scenarios: [
    webSearch,
    research,
    documents,
    image,
    imageAgain,
    pictureWithoutKey,
    memory,
    map,
    route,
    confidence,
    links,
  ],
};
