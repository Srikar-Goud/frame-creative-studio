export const library = [
  [
    "stock-event-horizon",
    "Event Horizon",
    "Sci-fi",
    "nebula space planet stars cosmic blue galaxy alien",
  ],
  [
    "stock-night-orbit",
    "Night Orbit",
    "Sci-fi",
    "earth planet space city lights future satellite",
  ],
  [
    "stock-departure",
    "Departure",
    "Sci-fi",
    "earth space astronaut satellite clouds planet",
  ],
  [
    "stock-lunar-phase",
    "Lunar Phase",
    "Sci-fi",
    "moon dark space monochrome lunar night",
  ],
  [
    "stock-after-midnight",
    "After Midnight",
    "Sci-fi",
    "stars mountains sky milky way night galaxy purple",
  ],
  [
    "stock-into-the-woods",
    "Into the Woods",
    "Horror",
    "black white forest trees dark fog shadow mystery",
  ],
  [
    "stock-the-keep",
    "The Keep",
    "Horror",
    "castle fog ancient gothic haunted ruins",
  ],
  [
    "stock-last-light",
    "Last Light",
    "Horror",
    "lone traveler flame torch ruins tunnel dark suspense",
  ],
  ["stock-grin", "Grin", "Horror", "clown mask black white fear scary"],
  [
    "stock-familiar",
    "Familiar",
    "Horror",
    "cat eyes black shadow green animal",
  ],
  [
    "stock-together",
    "Together",
    "Romance",
    "couple sunset bikes silhouette love pink",
  ],
  [
    "stock-golden-hour",
    "Golden Hour",
    "Romance",
    "heart hands love sunset warm",
  ],
  ["stock-letters", "Letters", "Romance", "flower book white rose love memory"],
  [
    "stock-heartbeats",
    "Heartbeats",
    "Romance",
    "hearts bokeh pink soft light love",
  ],
  ["stock-vows", "Vows", "Romance", "wedding bride flowers sunset love light"],
  [
    "stock-overdrive",
    "Overdrive",
    "Action",
    "car speed racing highway chase dark",
  ],
  [
    "stock-open-road",
    "Open Road",
    "Action",
    "motorcycle bike rider desert travel sunset",
  ],
  [
    "stock-sprint",
    "Sprint",
    "Action",
    "running race sport silhouette night blue",
  ],
  [
    "stock-break-point",
    "Break Point",
    "Action",
    "surf wave water ocean sport sea",
  ],
  [
    "stock-escape-route",
    "Escape Route",
    "Action",
    "desert road canyon red journey drive",
  ],
  [
    "stock-headliner",
    "Headliner",
    "Music",
    "singer microphone concert smoke stage live performance rock",
  ],
  [
    "stock-pulse",
    "Pulse",
    "Music",
    "crowd festival purple concert fans hands lights",
  ],
  [
    "stock-soundcheck",
    "Soundcheck",
    "Music",
    "microphone singer stage acoustic lights bokeh",
  ],
  [
    "stock-bedroom-sessions",
    "Bedroom Sessions",
    "Music",
    "guitar acoustic indie home studio musician",
  ],
  [
    "stock-encore",
    "Encore",
    "Music",
    "crowd stage lights festival concert orange fire",
  ],
  [
    "stock-still-waters",
    "Still Waters",
    "Nature",
    "mountain lake reflection alpine sunrise travel",
  ],
  [
    "stock-understory",
    "Understory",
    "Nature",
    "forest trees sunlight green woods peaceful",
  ],
  [
    "stock-highlands",
    "Highlands",
    "Nature",
    "hills mist fog landscape sunrise mountain valley",
  ],
  ["stock-undertow", "Undertow", "Nature", "ocean sea water waves blue calm"],
  [
    "stock-stone-circle",
    "Stone Circle",
    "Nature",
    "green field sunset landscape valley",
  ],
  [
    "stock-neon-alley",
    "Neon Alley",
    "Urban",
    "night city cyberpunk street blue purple neon",
  ],
  [
    "stock-downtown",
    "Downtown",
    "Urban",
    "new york city traffic street sunset",
  ],
  [
    "stock-electric-city",
    "Electric City",
    "Urban",
    "tokyo signs night neon city japan lights",
  ],
  [
    "stock-looking-up",
    "Looking Up",
    "Urban",
    "architecture skyscraper city buildings dark",
  ],
  ["stock-skyline", "Skyline", "Urban", "city buildings aerial blue dusk"],
  [
    "stock-collision",
    "Collision",
    "Abstract",
    "smoke ink red blue color paint energy",
  ],
  [
    "stock-prism",
    "Prism",
    "Abstract",
    "colorful glass rain yellow texture pink",
  ],
  [
    "stock-violet-hour",
    "Violet Hour",
    "Abstract",
    "gradient purple pink smooth background",
  ],
  [
    "stock-deep-blue",
    "Deep Blue",
    "Abstract",
    "gradient blue turquoise smooth background",
  ],
  [
    "stock-laser-haze",
    "Laser Haze",
    "Abstract",
    "festival light neon concert smoke crowd",
  ],
  [
    "stock-matinee",
    "Matinee",
    "Retro",
    "cinema pink neon sign film movie vintage",
  ],
  [
    "stock-on-air",
    "On Air",
    "Retro",
    "microphone vintage music radio singer golden",
  ],
  ["stock-rewind", "Rewind", "Retro", "boombox radio music tape vintage"],
  [
    "stock-archives",
    "Archives",
    "Retro",
    "records vinyl vintage sepia nostalgia music",
  ],
  [
    "stock-arcade",
    "Arcade",
    "Retro",
    "games console computer neon gaming vintage",
  ],
  [
    "stock-layers",
    "Layers",
    "Minimalist",
    "mountains soft fog pastel sunrise calm",
  ],
  [
    "stock-solitude",
    "Solitude",
    "Minimalist",
    "mountain peak blue sky solitude landscape",
  ],
  [
    "stock-infinity",
    "Infinity",
    "Minimalist",
    "stars sky space night black galaxy",
  ],
  [
    "stock-shoreline",
    "Shoreline",
    "Minimalist",
    "sea beach sunset waves pink peaceful sand",
  ],
  [
    "stock-house-lights",
    "House Lights",
    "Minimalist",
    "cinema theater seats movie red dark film",
  ],
].map(([id, title, category, tags]) => ({ id, title, category, tags }));
export const categories = Array.from(new Set(library.map((i) => i.category)));
const tokens = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];
export function rankLibrary(...fields: string[]) {
  const words = new Set(tokens(fields.join(" ")));
  return library
    .map((item) => {
      const score = (s: string) => tokens(s).filter((t) => words.has(t)).length;
      return {
        item,
        score:
          4 * score(item.category) + 2 * score(item.title) + score(item.tags),
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}
export function matches(item: (typeof library)[number], q: string) {
  const haystack = [item.category, item.title, item.tags]
    .join(" ")
    .toLowerCase();
  return tokens(q).every((word) => haystack.includes(word));
}
