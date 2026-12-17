export const editorTabs = {
  Content: [
    "titles",
    "recommendation",
    "short",
    "detailed",
    "hashtags",
    "tags",
  ],
  Artwork: ["thumbnails"],
  Promotion: ["hook", "comment", "captions", "shorts"],
  Preview: [],
} as const;
export type EditorTab = keyof typeof editorTabs;

export function workspaceRoute(hash: string, active = "") {
  const [page, projectId] = hash.replace(/^#/, "").split("/");
  if (page === "Editor") return { page: "Editor", id: projectId || active };
  return {
    page: ["Overview", "Studio", "Projects"].includes(page) ? page : "Overview",
    id: active,
  };
}

export function historyCheckpoint<T>(
  history: T[],
  previous: T,
  sameGroup: boolean,
) {
  return sameGroup ? history : [...history.slice(-49), previous];
}

export function fileStem(name: string) {
  return (
    Array.from(name.replace(/[\\/:*?"<>|\p{Cc}]/gu, "-").trim())
      .slice(0, 80)
      .join("")
      .trimEnd() || "frame-kit"
  );
}
export function generationError(error: unknown) {
  const network =
    error instanceof TypeError ||
    (error instanceof Error && error.name === "TimeoutError");
  return (
    (error instanceof Error ? error.message : "Generation failed.") +
    (network ? " Check your brief or connection and try again." : "")
  );
}
export function remaining(until: number, now: number) {
  return Math.max(0, Math.ceil((until - now) / 1000));
}

import { briefSchema, type Brief } from "./data";
export const genres = {
  Music: [
    "Electronic",
    "Pop",
    "Hip-hop",
    "Ambient",
    "Jazz",
    "Rock",
    "Indie",
    "Classical",
  ],
  "Short film": [
    "Sci-fi",
    "Drama",
    "Thriller",
    "Romance",
    "Comedy",
    "Documentary",
    "Animation",
  ],
};
export function briefIssues(b: Brief) {
  const issues: Partial<Record<keyof Brief, string>> = {};
  const result = briefSchema.safeParse(b);
  if (!result.success)
    for (const issue of result.error.issues) {
      const field = issue.path[0] as keyof Brief;
      issues[field] =
        (
          {
            name: "Enter a project name.",
            concept: "Describe your creative concept.",
            genre: "Enter a genre.",
            audience: "Tell us who this release is for.",
          } as Partial<Record<keyof Brief, string>>
        )[field] || issue.message;
    }
  return issues;
}
