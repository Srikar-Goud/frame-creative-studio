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
