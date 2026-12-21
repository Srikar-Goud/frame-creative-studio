import { designSchema } from "./art-model";
import { z } from "zod";
import { briefSchema, requestSchema } from "./data";
import { clientFields } from "./publishing";
import type { Project } from "./workspace";

// The editor permits in-progress copy, including empty fields.
const editableKit = requestSchema.shape.current.unwrap();
const rowSchema = z.object({
  id: z.uuid(),
  user_id: z.uuid(),
  brief: briefSchema,
  kit: editableKit,
  updated_at: z.iso.datetime({ offset: true }),
  metadata: z.object({
    design: designSchema.optional(),
    mode: z.enum(["demo", "sample", "live"]),
    model: z.string().nullable(),
    durationMs: z.number(),
    reason: z.string().optional(),
    retryAfter: z.number().optional(),
    fav: z.boolean(),
    selected: z.number().int().min(0).max(4),
    original: editableKit,
    channel: z.string(),
    logs: z.array(z.string()),
    logTimes: z.array(z.number()).optional(),
    locked: z.array(editableKit.keyof()).optional(),
    artwork: z
      .object({
        text: z.string(),
        font: z.enum(["Space", "Inter", "Instrument"]),
        size: z.number().min(38).max(140),
        position: z.enum(["Top", "Middle", "Bottom"]),
        colour: z.string().regex(/^#[a-f0-9]{6}$/i),
        gradient: z.boolean(),
      })
      .optional(),
    snapshots: z
      .array(
        z.object({
          kit: editableKit,
          selected: z.number().int().min(0).max(4),
          at: z.number(),
        }),
      )
      .max(20)
      .optional(),
  }),
});

export function toRow(userId: string, project: Project) {
  const {
    id,
    brief,
    kit,
    image: _image,
    updatedAt: _updatedAt,
    ...metadata
  } = project;
  return { id, user_id: userId, brief, kit, metadata };
}
export function fromRow(userId: string, value: unknown): Project {
  const row = rowSchema.parse(value);
  if (row.user_id !== userId) throw new Error("Project owner mismatch");
  return {
    ...clientFields(),
    ...row.metadata,
    id: row.id,
    brief: row.brief,
    kit: row.kit,
    updatedAt: Date.parse(row.updated_at),
  };
}

export type Change = {
  id: string;
  project: Project | null;
  importOnly?: boolean;
};
export function changesBetween(previous: Project[], next: Project[]) {
  const old = new Map(previous.map((p) => [p.id, p]));
  const changes: Change[] = [];
  for (const project of next) {
    const before = old.get(project.id);
    if (
      !before ||
      (project !== before &&
        JSON.stringify(toRow("", before)) !==
          JSON.stringify(toRow("", project)))
    ) {
      changes.push({ id: project.id, project });
    }
    old.delete(project.id);
  }
  for (const id of old.keys()) changes.push({ id, project: null });
  return changes;
}
export function applyChanges(projects: Project[], changes: Change[]) {
  const result = new Map(projects.map((p) => [p.id, p]));
  for (const { id, project, importOnly } of changes) {
    if (!project) result.delete(id);
    else if (!importOnly || !result.has(id)) result.set(id, project);
  }
  return [...result.values()];
}
export function importChanges(guest: Project[], cloud: Project[]): Change[] {
  const ids = new Set(cloud.map((p) => p.id));
  return guest
    .filter((p) => !ids.has(p.id))
    .map((project) => ({ id: project.id, project, importOnly: true }));
}
export function oauthDestination(origin: string, success: boolean) {
  return new URL(success ? "/#Projects" : "/?auth=failed", origin);
}
