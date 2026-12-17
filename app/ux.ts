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
