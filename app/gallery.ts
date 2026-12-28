import { blank, sample, type Brief, type Kit } from "./data";

function collection(
  mode: Brief["mode"],
  rows: [string, string, string, string, string, string][],
) {
  return rows.map(([image, name, genre, mood, subject, concept]) => ({
    asset: "stock-" + image,
    brief: {
      ...blank(mode === "Music"),
      name,
      genre,
      mood,
      concept,
      audience:
        mode === "Music"
          ? genre + " listeners"
          : "Fans of " + genre.toLowerCase() + " shorts",
      keywords: subject,
    },
  }));
}

const films = collection("Short film", [
  [
    "night-orbit",
    "Earth Calling",
    "Sci-fi",
    "Cinematic",
    "The last radio signal",
    "An orbital engineer hears her childhood radio station broadcasting from a planet that went silent a century ago.",
  ],
  [
    "together",
    "Borrowed Summer",
    "Romance",
    "Dreamy",
    "Two bikes, one summer",
    "Two strangers rent the same bicycle every Friday. A note under the saddle sends them riding toward the coast.",
  ],
  [
    "overdrive",
    "Exit 17",
    "Thriller",
    "Dark",
    "A road with no exit",
    "A night driver passes the same broken sign three times. On the fourth lap, someone has written his name on it.",
  ],
  [
    "house-lights",
    "Final Screening",
    "Drama",
    "Emotional",
    "The projectionist’s farewell",
    "On the last night of a neighborhood cinema, the projectionist splices decades of forgotten home movies into the feature.",
  ],
  [
    "into-the-woods",
    "The Quiet Mile",
    "Thriller",
    "Dark",
    "Footsteps in the fog",
    "A sound recordist follows an echo through a foggy forest and discovers it is always one step ahead.",
  ],
  [
    "break-point",
    "Salt Lines",
    "Documentary",
    "Cinematic",
    "A life between tides",
    "Three generations of surfers return to the break where their grandmother learned to stand on a board.",
  ],
  [
    "letters",
    "Return to Sender",
    "Romance",
    "Emotional",
    "A letter fifty years late",
    "A florist finds a love letter pressed between the pages of a secondhand book and sets out to deliver it.",
  ],
  [
    "lunar-phase",
    "Paper Moon",
    "Animation",
    "Dreamy",
    "A moon made of paper",
    "Each night a child cuts a tiny piece from the moon to light the way home for a lost moth.",
  ],
  [
    "familiar",
    "The Landlord",
    "Comedy",
    "Playful",
    "The cat who owns the house",
    "Three roommates compete for the biggest bedroom. The resident cat has other plans.",
  ],
  [
    "still-waters",
    "Mirror Lake",
    "Drama",
    "Cinematic",
    "Beneath the reflection",
    "A diver returns to a flooded valley to find the front door of the house where she grew up.",
  ],
  [
    "open-road",
    "West of Here",
    "Documentary",
    "Emotional",
    "Across the desert by bike",
    "A mechanic retraces his father’s delivery route on a motorcycle rebuilt from spare parts.",
  ],
  [
    "neon-alley",
    "Second Shift",
    "Sci-fi",
    "Dark",
    "Memories for sale",
    "A night clerk in a neon market discovers a memory of tomorrow among the lost property.",
  ],
]);
const tracks = collection("Music", [
  [
    "pulse",
    "Ultraviolet",
    "Electronic",
    "Cinematic",
    "A festival after dark",
    "A single synth pulse grows into a wall of bass as violet lights sweep across the crowd.",
  ],
  [
    "bedroom-sessions",
    "Window Seat",
    "Indie",
    "Dreamy",
    "A bedroom guitar session",
    "Rain taps the window in time with a fingerpicked guitar. A soft second voice joins on the final verse.",
  ],
  [
    "headliner",
    "No Signal",
    "Rock",
    "Dark",
    "A live guitar anthem",
    "A distorted riff cuts through stage smoke before the band drops out and leaves the crowd singing alone.",
  ],
  [
    "on-air",
    "Blue Room",
    "Jazz",
    "Emotional",
    "One microphone, one take",
    "Upright bass and brushed drums share a single microphone with a vocalist singing about the last train home.",
  ],
  [
    "rewind",
    "Side B",
    "Hip-hop",
    "Playful",
    "A cassette freestyle",
    "Tape clicks and playground chants set the beat for a verse about growing up above a record shop.",
  ],
  [
    "undertow",
    "Low Tide",
    "Ambient",
    "Dreamy",
    "An ocean soundscape",
    "A submerged microphone picks up the sound of stones rolling in the surf beneath long chords of bowed glass.",
  ],
  [
    "prism",
    "Candy Glass",
    "Pop",
    "Playful",
    "A kaleidoscope in motion",
    "Bright vocal stacks split into a dozen reflections as the dancers move through a room of colored glass.",
  ],
  [
    "soundcheck",
    "Empty Stage",
    "Indie",
    "Emotional",
    "An acoustic soundcheck",
    "Before the doors open, a singer tries out a new love song in an empty hall. The room becomes the backing choir.",
  ],
  [
    "highlands",
    "Mist Study",
    "Classical",
    "Cinematic",
    "Strings at sunrise",
    "A solo cello traces the contours of a mountain ridge. The quartet enters as the fog lifts.",
  ],
  [
    "electric-city",
    "Crosswalk",
    "Electronic",
    "Playful",
    "The rhythm of Tokyo",
    "Pedestrian signals and subway doors become the percussion for a dance filmed at street level.",
  ],
  [
    "collision",
    "Opposite Colors",
    "Rock",
    "Dark",
    "A duet in red and blue",
    "Two guitars trade jagged phrases as red and blue ink bleed together in slow motion.",
  ],
  [
    "archives",
    "Dust Loop",
    "Hip-hop",
    "Dreamy",
    "Vinyl and memories",
    "A crackling piano loop turns under quiet verses about the records left behind in a family attic.",
  ],
]);

// Alternate modes so both are visible before the first scroll.
export const gallery = films.flatMap((film, i) => [film, tracks[i]]);

export function galleryKit(b: Brief): Kit {
  const base = sample(b);
  const music = b.mode === "Music";
  const type = music ? "Music Video" : "Short Film";
  const hook = b.keywords;
  const short = hook + ".\n\n" + b.concept;
  const comment = music
    ? "Which sound would you sample from this track?"
    : "Which scene would you watch again?";
  return {
    ...base,
    titles: [
      base.titles[0],
      b.name + " — " + hook,
      hook + " | " + b.name,
      base.titles[3],
      b.name + " • " + b.genre + " " + type,
    ],
    hook,
    short,
    comment,
    detailed:
      short + "\n\n" + b.name + " | " + b.genre + " " + type + "\n\n" + comment,
    thumbnails: [
      "Frame the central idea — " +
        hook.toLowerCase() +
        ". Keep the title in the darkest third.",
      "Crop tightly around a single detail and set “" +
        b.name +
        "” in contrasting type.",
    ],
    captions: [
      b.name + " is out now. " + b.concept,
      hook + " — watch " + b.name + " on our channel.",
    ],
    shorts: [
      "Open on “" +
        hook +
        "”. Cut to the " +
        (music ? "first downbeat" : "opening shot") +
        " and close with the title.",
    ],
  };
}
