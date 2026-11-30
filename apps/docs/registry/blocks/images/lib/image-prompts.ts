/* What the / menu, the prompt library and the empty chat offer: a kind of picture, with a request that makes one. */

export interface ImagePrompt {
  /** The slash command, without the slash. */
  command: string;
  title: string;
  /** The request it fills in, ready to send or change. */
  prompt: string;
}

export const IMAGE_PROMPTS: readonly ImagePrompt[] = [
  {
    command: "poster",
    title: "Poster",
    prompt:
      "A screen-printed concert poster for a made-up band called NIGHT HERON, a heron standing in reeds under a huge orange moon, bold condensed lettering, three flat ink colours, on a warm terracotta backdrop",
  },
  {
    command: "interior",
    title: "Interior design",
    prompt:
      "An isometric cutaway of a small sunlit reading room with a green armchair, tall bookshelves, a rug and a hanging plant, soft clay render style, floating on a lilac backdrop",
  },
  {
    command: "logo",
    title: "Logo",
    prompt:
      "A flat one-colour logo mark of a paper boat inside a circle, thick even lines, deep teal on a pale blue-grey backdrop, centred, no lettering",
  },
  {
    command: "illustration",
    title: "Illustration",
    prompt:
      "A warm gouache illustration of a child in a yellow raincoat and a shaggy dog sharing an umbrella, soft textured brushwork, on a lavender backdrop",
  },
  {
    command: "portrait",
    title: "Portrait",
    prompt:
      "A studio portrait photo of a man in his sixties with a grey beard and round glasses, wearing a navy sweater, soft window light, plain warm grey backdrop, shoulders up, natural skin",
  },
  {
    command: "icon",
    title: "Icon set",
    prompt:
      "Four simple rounded icons in a two by two grid, a kite, a teapot, a cactus and a comet, cream coloured flat shapes on a deep teal backdrop, even spacing",
  },
  {
    command: "product",
    title: "Product photo",
    prompt:
      "A studio product photo of a ribbed glass bottle of hand soap with a brass pump on a pale pink set, soft shadow, morning light, minimal styling",
  },
  {
    command: "merch",
    title: "Merch",
    prompt:
      "A white tote bag hanging from a wooden peg, printed with a playful drawing of an octopus juggling oranges, against a bright blue wall, product photo",
  },
  {
    command: "infographic",
    title: "Infographic",
    prompt:
      "A clean infographic style drawing of the water cycle with a mountain, a river, the sea and clouds joined by three curved arrows, flat shapes, soft blue palette, no lettering",
  },
  {
    command: "flyer",
    title: "Flyer",
    prompt:
      "A photocopied street flyer pinned to a cork board that reads PLANT SWAP in heavy black letters above a black and white photo of a potted fern, and SATURDAY 10 AM below it, on a charcoal backdrop",
  },
  {
    command: "book",
    title: "Book cover",
    prompt:
      "A hardback novel standing upright, its cover a painted lighthouse on a cliff at dusk with the title THE LONG TIDE in elegant serif capitals, on a soft blue backdrop",
  },
  {
    command: "album",
    title: "Album cover",
    prompt:
      "A square album cover with an abstract iridescent liquid chrome shape in violet, lime and black, slightly blurred, with small type reading SLOW ORBIT in one corner, on a pale violet backdrop",
  },
  {
    command: "packaging",
    title: "Packaging",
    prompt:
      "A small paper box of loose leaf tea with a minimal label reading FERN and a simple green leaf drawing, standing on a peach backdrop, soft studio light",
  },
  {
    command: "ad",
    title: "Ad",
    prompt:
      "An advert style photo of a hand holding a bright orange sparkling drink can against a hot pink backdrop, with hand lettered words TRY IT COLD in the corner",
  },
  {
    command: "social",
    title: "Social post",
    prompt:
      "A social media post layout, a photo of a breakfast table from above with coffee and toast, large rounded white words SLOW MORNINGS across the middle, on a sage green backdrop",
  },
];
