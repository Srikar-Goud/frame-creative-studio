import { z } from "zod";
const line = (n: number) => z.string().trim().min(1).max(n);
export const briefSchema = z.strictObject({
  mode: z.enum(["Short film", "Music"]),
  name: line(80),
  concept: line(2000),
  genre: line(60),
  mood: line(60),
  audience: line(160),
  language: line(50),
  length: z.enum(["Short", "Detailed"]),
  keywords: z.string().trim().max(200),
});
export type Brief = z.infer<typeof briefSchema>;
const list = z.array(line(500)).min(1).max(8);
export const kitSchema = z.strictObject({
  titles: z.array(line(100)).length(5),
  recommendation: line(400),
  short: line(600),
  detailed: line(5000),
  hashtags: z
    .array(line(60).regex(/^#[^\s#]+$/u))
    .min(1)
    .max(12),
  tags: z.array(line(80)).min(1).max(20),
  thumbnails: list,
  hook: line(300),
  comment: line(600),
  captions: list,
  shorts: list,
});
export type Kit = z.infer<typeof kitSchema>;
export const requestSchema = z.strictObject({
  brief: briefSchema,
  instruction: line(500).optional(),
  current: z
    .strictObject({
      titles: z.array(z.string().max(100)).length(5),
      recommendation: z.string().max(5000),
      short: z.string().max(600),
      detailed: z.string().max(5000),
      hashtags: z.array(z.string().max(60)).max(100),
      tags: z.array(z.string().max(5000)),
      thumbnails: z.array(z.string().max(5000)),
      hook: z.string().max(5000),
      comment: z.string().max(5000),
      captions: z.array(z.string().max(5000)),
      shorts: z.array(z.string().max(5000)),
    })
    .optional(),
  section: kitSchema.keyof().optional(),
});
export type Input = z.infer<typeof requestSchema>;
export const labels = {
  titles: "Video titles",
  recommendation: "Why the first title works",
  short: "Short description",
  detailed: "Detailed description",
  hashtags: "Hashtags",
  tags: "Search tags",
  thumbnails: "Thumbnail concepts",
  hook: "Promotional hook",
  comment: "Pinned comment",
  captions: "Social captions",
  shorts: "Short-form ideas",
};
export const examples: Brief[] = [
  {
    mode: "Short film",
    name: "The Last Light",
    concept:
      "A lone traveler crosses a dying planet to witness the last sunset. A silent story about memory, loss and the courage to let go.",
    genre: "Sci-fi",
    mood: "Cinematic",
    audience: "Fans of atmospheric sci-fi",
    language: "English",
    length: "Detailed",
    keywords: "solar eclipse, solitude",
  },
  {
    mode: "Music",
    name: "After Hours",
    concept:
      "A nocturnal electronic track built from whispered vocals, tape hiss and slow synths. A walk through a city after everyone has gone home.",
    genre: "Electronic",
    mood: "Dreamy",
    audience: "Late-night listeners",
    language: "English",
    length: "Detailed",
    keywords: "midnight, synths",
  },
];
export const blank = (music = false): Brief => ({
  ...examples[+music],
  name: "",
  concept: "",
  keywords: "",
  audience: "",
  genre: examples[+music].genre,
});
export function sample(b: Brief, instruction = "", version = 0): Kit {
  const film = b.mode === "Short film",
    name = b.name.slice(0, 60),
    type = film ? "Short Film" : "Music Video";
  const topic =
    b.keywords.split(",")[0].trim() || (film ? "Silence" : "Midnight");
  const title = instruction.includes("concise")
    ? name
    : instruction.includes("emotional")
      ? "Why I Still Remember " + name
      : instruction.includes("professional")
        ? name + " | Official " + type
        : instruction || version % 2
          ? name + " — Echoes of " + topic.slice(0, 25)
          : name + " | A " + b.mood + " " + type;
  const hook = film
    ? "What would you hold on to if tomorrow never came?"
    : "What does the city sound like when nobody is listening?";
  const short = hook + "\n\n" + b.concept.slice(0, 420);
  return {
    titles: [
      title.slice(0, 100),
      name + " — " + (film ? "Beyond the Horizon" : "Midnight Sessions"),
      (film ? "One Last Sunset" : "Lights Out") + " | " + name,
      name + " • Official " + type,
      (film ? "A World Without Tomorrow" : "The Space Between Notes") +
        " — " +
        name,
    ],
    recommendation:
      "The opening puts the project name first so returning viewers can recognize it at a glance.",
    short,
    detailed:
      short +
      "\n\n" +
      (film
        ? "Watch the shadows stretch across the landscape. In the space between two breaths, an entire world changes."
        : "Put on headphones and listen for the moment the pulse slips behind the vocal. Let the last note linger.") +
      "\n\n" +
      name +
      " is a " +
      b.genre.toLowerCase() +
      " " +
      type.toLowerCase() +
      " for " +
      b.audience.toLowerCase() +
      ". " +
      (film ? "Which frame stayed with you?" : "Where would you play it?"),
    hashtags: [
      "#" + (name.replace(/[^\p{L}\p{N}]/gu, "") || "Frame"),
      film ? "#ShortFilm" : "#MusicVideo",
      "#" + b.mood.replace(/\s/g, ""),
    ],
    tags: [
      name,
      b.genre,
      type,
      b.mood,
      ...b.keywords
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ],
    thumbnails: film
      ? [
          "A lone figure against a giant amber sun. Keep the sky clear of type.",
          "A close-up of an eye reflecting the horizon.",
        ]
      : [
          "A blue silhouette wearing headphones against a wall of haze.",
          "A deserted intersection with the title in thin white type.",
        ],
    hook,
    comment: film
      ? "If you could save one memory, which would it be?"
      : "What city does this track remind you of?",
    captions: [
      hook + " " + name + " is out now.",
      name + " • Watch the full " + type.toLowerCase() + " on our channel.",
    ],
    shorts: [
      film
        ? "Loop the final sunset back into the opening shot."
        : "Cut a twelve-second city walk to the beat.",
    ],
  };
}
export type Result = {
  mode: "demo" | "live" | "sample";
  model: string | null;
  durationMs: number;
  reason?: string;
  retryAfter?: number;
  kit: Kit;
};

export function localRevision(
  kit: Kit,
  proposal: Kit,
  section?: keyof Kit,
): Kit {
  const field = section || "titles";
  const next = proposal[field];
  const changed = JSON.stringify(next) !== JSON.stringify(kit[field]);
  if (!section) {
    const titles = [...kit.titles];
    titles[0] = next[0] === titles[0] ? proposal.titles[1] : proposal.titles[0];
    return { ...kit, titles };
  }
  if (changed) return { ...kit, [field]: next };
  if (Array.isArray(next))
    return {
      ...kit,
      [field]:
        next.length === 1
          ? [...next, "Try a different opening shot."]
          : [...next.slice(1), next[0]],
    };
  const alternative =
    field === "recommendation"
      ? "The first option introduces the project before describing its style."
      : field === "comment"
        ? "What stood out to you on a second watch?"
        : field === "hook"
          ? "Some moments stay with us long after the screen goes dark."
          : next.split("\n\n").reverse().join("\n\n");
  return { ...kit, [field]: alternative };
}
