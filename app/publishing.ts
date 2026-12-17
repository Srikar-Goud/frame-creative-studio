import { examples, type Brief, type Kit } from "./data";
export type Field = keyof Kit;
export type Snapshot = { kit: Kit; selected: number; at: number };
export const defaults = {
  text: "",
  font: "Space",
  size: 88,
  position: "Bottom",
  colour: "#ffffff",
  gradient: true,
};
export type Artwork = typeof defaults;
export function clientFields() {
  return {
    locked: [] as Field[],
    snapshots: [] as Snapshot[],
    artwork: { ...defaults },
    logTimes: [] as number[],
  };
}
export function preserve(current: Kit, replacement: Kit, locked: Field[]) {
  return {
    ...replacement,
    ...Object.fromEntries(locked.map((f) => [f, current[f]])),
  };
}
export function checkpoint(list: Snapshot[], entry: Snapshot) {
  return [entry, ...list].slice(0, 20);
}
export const templates: Record<string, Brief> = {
  Trailer: {
    ...examples[0],
    name: "Before the Storm",
    concept:
      "A coastal town receives an evacuation warning. Cut between silent streets and a rescue crew racing the incoming tide. End on a cliffhanger.",
    genre: "Thriller",
    audience: "Suspense fans",
    keywords: "trailer, storm",
  },
  "Lyric video": {
    ...examples[1],
    name: "Paper Planes",
    concept:
      "Handwritten lyrics unfold across postcards from a long-distance relationship, synced to an intimate acoustic chorus.",
    genre: "Indie",
    audience: "Acoustic pop fans",
    keywords: "lyrics, acoustic",
  },
  Vlog: {
    ...examples[0],
    name: "Market Morning",
    concept:
      "Walk through a local food market at dawn and meet the people behind three favorite street dishes.",
    genre: "Documentary",
    mood: "Playful",
    audience: "Food and travel enthusiasts",
    keywords: "vlog, street food",
  },
  "Behind the scenes": {
    ...examples[0],
    name: "Building the Last Light",
    concept:
      "Follow the camera and lighting teams through one practical sunset shot, from storyboards to the final take.",
    genre: "Documentary",
    audience: "Emerging filmmakers",
    keywords: "cinematography, practical effects",
  },
  "Album announcement": {
    ...examples[1],
    name: "Parallel Lines",
    concept:
      "Introduce a new record through fragments of three tracks, moving from the quiet opener to the dance floor finale.",
    genre: "Electronic",
    audience: "Electronic music fans",
    keywords: "album reveal, tracklist",
  },
  "Festival submission": {
    ...examples[0],
    name: "The Crossing",
    concept:
      "Two siblings meet on the last ferry home. A restrained short about reconciliation told in one continuous take.",
    genre: "Drama",
    mood: "Emotional",
    audience: "Festival programmers and independent film audiences",
    keywords: "one take, festival short",
  },
};
export const platforms = {
  youtube: "YouTube description (with chapter placeholders)",
  thread: "X thread",
  instagram: "Instagram caption",
};
export type Platform = keyof typeof platforms;
export function truncate(text: string, n: number) {
  const points = Array.from(text);
  return points.length > n
    ? points
        .slice(0, n - 1)
        .join("")
        .trimEnd() + "…"
    : text;
}
export function formatted(k: Kit, index: number, target: Platform) {
  const tags = k.hashtags.join(" ");
  if (target === "youtube") {
    const end =
      "\n\nChapters\n00:00 [Intro]\n00:15 [First section]\n00:45 [Final section]\n\n" +
      truncate(tags, 900);
    return truncate(k.detailed, 5000 - Array.from(end).length) + end;
  }
  if (target === "instagram")
    return truncate(
      [k.captions[0], k.short, tags].filter(Boolean).join("\n\n"),
      2200,
    );
  const posts: string[] = [];
  for (const paragraph of [k.titles[index], k.hook, ...k.captions, tags]) {
    let rest = paragraph.trim();
    while (rest) {
      const part = Array.from(rest).slice(0, 130).join("");
      const cut =
        part.length === rest.length
          ? part.length
          : part.lastIndexOf(" ") > 40
            ? part.lastIndexOf(" ")
            : part.length;
      posts.push(rest.slice(0, cut));
      rest = rest.slice(cut).trim();
    }
  }
  return posts.map((s, i) => i + 1 + "/" + posts.length + " " + s).join("\n\n");
}
export function cover(width: number, height: number) {
  const scale = Math.max(1280 / width, 720 / height);
  return [
    (1280 - width * scale) / 2,
    (720 - height * scale) / 2,
    width * scale,
    height * scale,
  ] as const;
}
