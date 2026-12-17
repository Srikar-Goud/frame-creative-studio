"use client";

import { useEffect, useRef, useState, type SetStateAction } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Project } from "./workspace";
import {
  applyChanges,
  changesBetween,
  fromRow,
  importChanges,
  toRow,
  type Change,
} from "./project-sync";
import { readImage, writeImages } from "./images";

type State = {
  owner: string;
  projects: Project[];
  status: string;
  loaded: boolean;
};
const initial: State = {
  owner: "",
  projects: [],
  status: "Loading projects…",
  loaded: false,
};
const journalKey = (owner: string) => "frame.sync.pending." + owner;
const imageKey = (owner: string, id: string) => owner + ":" + id;
const columns = "id,user_id,brief,kit,metadata,updated_at";

export function useCloudProjects(client: SupabaseClient | null, owner: string) {
  const [state, setState] = useState(initial);
  const current = useRef(initial);
  const pending = useRef(new Map<string, Change>());
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const queue = useRef(Promise.resolve());
  function publish(next: State) {
    current.current = next;
    setState(next);
  }
  function journal() {
    localStorage.setItem(
      journalKey(owner),
      JSON.stringify(
        [...pending.current.values()].map(({ project, ...change }) => {
          if (!project) return { ...change, project: null };
          const { image: _image, ...data } = project;
          return { ...change, project: data };
        }),
      ),
    );
  }

  function schedule() {
    clearTimeout(timer.current);
    const version = generation.current;
    timer.current = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        if (version !== generation.current || !pending.current.size) return;
        const batch = [...pending.current.values()];
        try {
          for (const change of batch) {
            if (version !== generation.current) return;
            const table = client!.from("projects");
            const response = change.project
              ? await table.upsert(toRow(owner, change.project), {
                  onConflict: "user_id,id",
                  ignoreDuplicates: change.importOnly,
                })
              : await table.delete().eq("user_id", owner).eq("id", change.id);
            if (response.error) throw response.error;
            if (version !== generation.current) return;
            if (pending.current.get(change.id) === change) {
              pending.current.delete(change.id);
              journal();
            }
          }
          if (!pending.current.size)
            publish({ ...current.current, status: "Saved to account" });
        } catch {
          if (version === generation.current)
            publish({
              ...current.current,
              status: "Sync failed. Retry from Account.",
            });
        }
      });
    }, 500);
  }

  async function load() {
    const version = generation.current;
    publish({ ...current.current, status: "Loading projects…" });
    try {
      const projects: Project[] = [];
      const pageSize = 100;
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await client!
          .from("projects")
          .select(columns)
          .eq("user_id", owner)
          .order("id")
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        projects.push(...data.map((row) => fromRow(owner, row)));
        if (data.length < pageSize) break;
      }
      const merged = applyChanges(projects, [...pending.current.values()]);
      const withImages = await Promise.all(
        merged.map(async (p) => {
          try {
            return {
              ...p,
              image: p.image || (await readImage(imageKey(owner, p.id))),
            };
          } catch {
            return p;
          }
        }),
      );
      if (version !== generation.current) return;
      publish({
        owner,
        projects: withImages,
        loaded: true,
        status: pending.current.size
          ? "Saving to account…"
          : "Saved to account",
      });
      schedule();
    } catch {
      if (version === generation.current)
        publish({
          ...current.current,
          status: "Could not load projects. Retry from Account.",
        });
    }
  }

  useEffect(() => {
    generation.current++;
    clearTimeout(timer.current);
    let changes: Change[] = [];
    if (owner) {
      try {
        const saved = JSON.parse(
          localStorage.getItem(journalKey(owner)) || "[]",
        );
        if (Array.isArray(saved)) changes = saved;
      } catch {
        /* A fresh server read can still recover synced projects. */
      }
    }
    pending.current = new Map(changes.map((change) => [change.id, change]));
    publish({ ...initial, owner, projects: applyChanges([], changes) });
    if (owner && client) void load();
    return () => {
      generation.current++;
      clearTimeout(timer.current);
    };
  }, [owner, client]);

  function commit(next: Project[], changes: Change[]) {
    for (const change of changes) pending.current.set(change.id, change);
    publish({
      ...current.current,
      projects: next,
      status: pending.current.size ? "Saving to account…" : "Saved to account",
    });
    try {
      journal();
    } catch {
      publish({
        ...current.current,
        status: "Local backup failed. Keep this tab open.",
      });
    }
    schedule();
  }
  function store(action: SetStateAction<Project[]>) {
    const before = current.current;
    if (before.owner !== owner || !before.loaded) return;
    const next =
      typeof action === "function" ? action(before.projects) : action;
    const oldImages = new Map(before.projects.map((p) => [p.id, p.image]));
    const images = new Map<string, string | undefined>();
    for (const p of next) {
      if (oldImages.get(p.id) !== p.image)
        images.set(imageKey(owner, p.id), p.image);
      oldImages.delete(p.id);
    }
    for (const id of oldImages.keys())
      images.set(imageKey(owner, id), undefined);
    commit(next, changesBetween(before.projects, next));
    if (images.size)
      void writeImages(images).catch(() => {
        if (current.current.owner === owner)
          publish({
            ...current.current,
            status: "Thumbnail could not be saved on this device.",
          });
      });
  }
  function importLocal(guest: Project[]) {
    if (!current.current.loaded || current.current.owner !== owner) return;
    const changes = importChanges(guest, current.current.projects);
    const images = new Map<string, string | undefined>();
    for (const change of changes) {
      if (change.project?.image)
        images.set(imageKey(owner, change.id), change.project.image);
    }
    commit(applyChanges(current.current.projects, changes), changes);
    if (images.size)
      void writeImages(images).catch(() => {
        if (current.current.owner === owner)
          publish({
            ...current.current,
            status: "Imported thumbnails could not be saved on this device.",
          });
      });
  }
  function retry() {
    if (!current.current.loaded) void load();
    else {
      publish({ ...current.current, status: "Saving to account…" });
      schedule();
    }
  }
  return {
    ...(state.owner === owner ? state : initial),
    store,
    importLocal,
    retry,
  };
}
