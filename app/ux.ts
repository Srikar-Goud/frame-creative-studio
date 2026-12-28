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

export function newestFirst<T extends { updatedAt: number }>(list: T[]) {
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}
export function migrateDate<T extends { updatedAt?: number }>(project: T) {
  return { ...project, updatedAt: project.updatedAt ?? 0 };
}
type Change = { kind: "same" | "add" | "remove"; text: string };
export function wordDiff(before: string, after: string): Change[] {
  const split = (s: string) => s.match(/[\p{L}\p{M}\p{N}]+|\s+|[^\s]/gu) || [];
  const a = split(before),
    b = split(after),
    result: Change[] = [];
  function emit(kind: Change["kind"], text: string) {
    const prev = result.at(-1);
    if (prev?.kind === kind) prev.text += text;
    else if (text) result.push({ kind, text });
  }
  // Bound the LCS table for long pasted lists by comparing chunks independently.
  function compare(x: string[], y: string[]) {
    if (x.length * y.length > 2_000_000) {
      const i = Math.floor(x.length / 2),
        j = Math.floor(y.length / 2);
      compare(x.slice(0, i), y.slice(0, j));
      compare(x.slice(i), y.slice(j));
      return;
    }
    const rows = Array.from(
      { length: x.length + 1 },
      () => new Uint16Array(y.length + 1),
    );
    for (let i = x.length - 1; i >= 0; i--)
      for (let j = y.length - 1; j >= 0; j--) {
        rows[i][j] =
          x[i] === y[j]
            ? 1 + rows[i + 1][j + 1]
            : Math.max(rows[i + 1][j], rows[i][j + 1]);
      }
    let i = 0,
      j = 0;
    while (i < x.length || j < y.length) {
      if (x[i] === y[j]) {
        emit("same", x[i++]);
        j++;
      } else if (
        j === y.length ||
        (i < x.length && rows[i + 1][j] >= rows[i][j + 1])
      )
        emit("remove", x[i++]);
      else emit("add", y[j++]);
    }
  }
  compare(a, b);
  return result;
}

export function greetingName(profile?: Record<string, unknown>) {
  for (const value of [profile?.given_name, profile?.full_name, profile?.name]) {
    if (typeof value !== "string" || value.includes("@")) continue;
    const first = value.trim().split(/\s+/)[0];
    if (first && first.length <= 24) return first;
  }
}
