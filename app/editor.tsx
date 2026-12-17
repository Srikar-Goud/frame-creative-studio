"use client";
import { useState, useEffect, useRef } from "react";
import { Thumbnail, Preview } from "./artwork";
import {
  formatted,
  platforms,
  checkpoint,
  preserve,
  type Platform,
} from "./publishing";
import { wordDiff } from "./ux";
import { Grow, Retry } from "./controls";
import { fileStem, generationError } from "./ux";
import { motion } from "motion/react";
import { StudioDialog } from "./dialog";
import { editorTabs, historyCheckpoint, type EditorTab } from "./ux";
import {
  Copy,
  Heart,
  Undo2,
  RotateCcw,
  Redo2,
  History,
  Lock,
  LockOpen,
  RefreshCw,
  ArrowLeft,
  Sparkles,
  Download,
  X,
  Check,
  Plus,
} from "lucide-react";
import { Kit, Input, Result, labels, sample, localRevision } from "./data";
import { Project, origin } from "./workspace";
type Field = keyof Kit;
const fields = Object.keys(labels) as Field[];
function content(k: Kit, f: Field) {
  const value = k[f];
  return typeof value === "string"
    ? value
    : value.join(f === "tags" ? ", " : f === "hashtags" ? " " : "\n");
}
const directions = [
  "Make the title more cinematic",
  "Make copy more emotional",
  "Make copy more concise",
  "Make language more professional",
  "Explore a different creative direction",
];
export function Editor({
  p,
  update,
  request,
  toast,
  retryUntil,
  saveStatus,
  back,
}: {
  p: Project;
  update: (p: Project) => void;
  request: (body: Input) => Promise<Result>;
  toast: (s: string) => void;
  retryUntil: number;
  saveStatus: string;
  back: () => void;
}) {
  const [history, drawer] = useState(false);
  const future = useRef<Project[]>([]);
  const [target, platform] = useState<Platform>("youtube");
  const [instruction, set] = useState(directions[0]),
    [pending, show] = useState<Result | null>(null),
    [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [tag, type] = useState(""),
    [length, choose] = useState<"short" | "detailed">(
      p.brief.length === "Short" ? "short" : "detailed",
    );
  const [tab, setTab] = useState<EditorTab>("Content");
  const [reset, setReset] = useState(false);
  const group = useRef<{ field: string; time: number } | null>(null);
  const latest = useRef(p);
  latest.current = p;
  const past = useRef<Project[]>([]),
    k = p.kit;
  function edit(patch: Partial<Project>, field?: string) {
    const now = Date.now();
    const sameGroup =
      !!field &&
      group.current?.field === field &&
      now - group.current.time < 1000;
    past.current = historyCheckpoint(past.current, latest.current, sameGroup);
    group.current = field ? { field, time: now } : null;
    future.current = [];
    const previous = latest.current;
    const next = { ...previous, ...patch };
    if (patch.kit && !sameGroup)
      next.snapshots = checkpoint(previous.snapshots, {
        kit: previous.kit,
        selected: previous.selected,
        at: now,
      });
    if (patch.logs)
      next.logTimes = [
        ...previous.logs.map((_, i) => previous.logTimes[i] || 0),
        now,
      ];
    latest.current = next;
    update(next);
  }
  function change(f: Field, value: string | string[]) {
    edit({ kit: { ...latest.current.kit, [f]: value } }, f);
  }
  function travel(redo: boolean) {
    group.current = null;
    const from = redo ? future : past,
      to = redo ? past : future;
    const entry = from.current.pop();
    if (!entry) {
      toast(redo ? "Nothing to redo" : "Nothing to undo");
      return;
    }
    const current = latest.current;
    to.current.push(current);
    const next = {
      ...entry,
      logs: current.logs,
      logTimes: current.logTimes,
      snapshots: current.snapshots,
    };
    latest.current = next;
    update(next);
    toast(redo ? "Change redone" : "Change undone");
  }
  function undo() {
    travel(false);
  }
  function serialize(md = false) {
    return (
      (md ? "# " : "") +
      p.brief.name +
      "\n" +
      p.logs.join(" • ") +
      "\nSelected title — " +
      k.titles[p.selected] +
      "\n\n" +
      fields
        .map((f) => (md ? "## " : "") + labels[f] + "\n" + content(k, f))
        .join("\n\n")
    );
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast("Copied to clipboard");
    } catch {
      toast("Clipboard access denied. Select and copy manually.");
    }
  }
  function download(ext: string) {
    const isPlatform = Object.hasOwn(platforms, ext);
    if (isPlatform) platform(ext as Platform);
    const text = isPlatform
      ? formatted(k, p.selected, ext as Platform)
      : ext === "json"
        ? JSON.stringify(
            {
              project: p.brief,
              selected: k.titles[p.selected],
              generations: p.logs,
              ...k,
            },
            null,
            2,
          )
        : serialize(ext === "md");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    a.download =
      fileStem(p.brief.name) + (isPlatform ? "-" + ext + ".txt" : "." + ext);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("Download started");
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!e.metaKey && !e.ctrlKey) return;
      if (e.key === "s") {
        e.preventDefault();
        download("txt");
      }
      if (
        e.key.toLowerCase() === "z" &&
        !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement).tagName) &&
        !busy &&
        !pending
      ) {
        e.preventDefault();
        travel(e.shiftKey);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  async function refine(section?: Field) {
    if (section && p.locked.includes(section)) return;
    wait(section || "director");
    fail("");
    try {
      const input = {
        brief: p.brief,
        current: k,
        section,
        instruction: section ? undefined : instruction,
      };
      const r: Result =
        p.mode === "sample"
          ? { ...p, kit: sample(p.brief, input.instruction, p.logs.length) }
          : await request(input);
      if (r.mode === "demo" && p.mode === "live") {
        toast("Gemini unavailable. Live copy preserved.");
        fail((r.reason || "Unavailable") + " Your live kit was kept. " + "");
        return;
      }
      if (r.mode !== "live") r.kit = localRevision(k, r.kit, section);
      if (section) {
        const kit = { ...latest.current.kit, [section]: r.kit[section] };
        if (
          section === "titles" &&
          r.mode === "live" &&
          !p.locked.includes("recommendation")
        )
          kit.recommendation = r.kit.recommendation;
        edit({
          kit,
          logs: [...latest.current.logs, origin(r) + " · " + labels[section]],
        });
        toast(origin(r) + " • Section updated");
      } else show(r);
    } catch (e) {
      toast("Refinement failed. Try again.");
      fail(generationError(e));
    } finally {
      wait("");
    }
  }
  const changes = pending
    ? fields.filter(
        (f) =>
          !p.locked.includes(f) && content(k, f) !== content(pending.kit, f),
      )
    : [];
  function decide(f: Field, accept: boolean) {
    if (!pending || p.locked.includes(f)) return;
    if (accept)
      edit({
        kit: { ...latest.current.kit, [f]: pending.kit[f] },
        logs: [
          ...latest.current.logs,
          origin(pending) + " · Director · " + labels[f],
        ],
      });
    if (changes.length === 1) show(null);
    else if (!accept) show({ ...pending, kit: { ...pending.kit, [f]: k[f] } });
    toast(accept ? "Section accepted" : "Section discarded");
  }
  return (
    <div className="wrap">
      <div className="row">
        <button onClick={back}>
          <ArrowLeft /> Edit brief
        </button>
        <span className="status" role="status">
          {saveStatus}
        </span>
      </div>
      <h1 className="editor-title">{p.brief.name}</h1>
      <p className={"source generation-origin " + p.mode}>
        <strong>
          {p.mode === "live"
            ? "Live AI"
            : p.mode === "sample"
              ? "Sample"
              : "Demo template"}
        </strong>{" "}
        {origin(p)}{" "}
        {p.mode === "demo" &&
          [p.reason, "Local English templates only."].join(" ")}{" "}
        {p.mode === "sample" && "Local examples only. No quota used."}
      </p>
      <Retry until={retryUntil} />
      {history && (
        <StudioDialog title="History" onClose={() => drawer(false)}>
          <h3>Kit snapshots</h3>
          {!p.snapshots.length && (
            <p>Previous versions appear here when you edit your kit.</p>
          )}
          {p.snapshots.map((entry, i) => (
            <div className="item" key={i}>
              <div>
                <small>{new Date(entry.at).toLocaleString()}</small>
                {entry.kit.titles[entry.selected]}
              </div>
              <button
                className="btn"
                onClick={() => {
                  edit({ kit: entry.kit, selected: entry.selected });
                  drawer(false);
                  toast("Snapshot restored");
                }}
              >
                Restore
              </button>
            </div>
          ))}
          <h3 className="mt-6">Generation history</h3>
          {p.logs.map((log, i) => (
            <p key={i}>
              <small>
                {p.logTimes[i]
                  ? new Date(p.logTimes[i]).toLocaleString()
                  : "Date unknown"}
              </small>
              {log}
            </p>
          ))}
        </StudioDialog>
      )}
      <div className="kit-actions flex gap-3 flex-wrap my-6">
        <button className="btn primary" onClick={() => copy(serialize())}>
          <Copy /> Copy kit
        </button>
        <button
          className="btn"
          disabled={!!busy}
          onClick={undo}
          title="Ctrl / Cmd + Z"
        >
          <Undo2 /> Undo
        </button>
        <button className="btn" disabled={!!busy} onClick={() => travel(true)}>
          <Redo2 />
          Redo
        </button>
        <button
          className="btn"
          disabled={!!busy}
          onClick={() => {
            setReset(true);
          }}
        >
          <RotateCcw />
          Reset kit
        </button>
        <button className="btn" disabled={!!busy} onClick={() => drawer(true)}>
          <History />
          History
        </button>
        <label className="export-select">
          <Download />
          <span className="sr-only">Download format</span>
          <select
            aria-label="Download format"
            value=""
            onChange={(e) => {
              if (e.target.value === "copy")
                void copy(formatted(k, p.selected, target));
              else if (e.target.value) download(e.target.value);
            }}
          >
            <option value="" disabled>
              Export
            </option>
            <option value="txt">Text (.txt)</option>
            <option value="md">Markdown (.md)</option>
            <option value="json">JSON (.json)</option>
            {Object.entries(platforms).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
            <option value="copy">Copy formatted</option>
          </select>
        </label>
      </div>
      <div className="export-hint status">
        Ctrl/⌘+S downloads a TXT file. Copy formatted uses {platforms[target]}.
      </div>
      {error && (
        <p className="failure" role="alert">
          {error}
        </p>
      )}
      <div
        className="editor-tabs"
        role="tablist"
        aria-label="Release kit sections"
      >
        {(Object.keys(editorTabs) as EditorTab[]).map((name, index, tabs) => (
          <button
            key={name}
            id={"tab-" + name}
            role="tab"
            aria-selected={tab === name}
            aria-controls={"panel-" + name}
            tabIndex={tab === name ? 0 : -1}
            onClick={() => {
              setTab(name);
              group.current = null;
            }}
            onKeyDown={(e) => {
              const next =
                e.key === "ArrowRight"
                  ? (index + 1) % tabs.length
                  : e.key === "ArrowLeft"
                    ? (index + tabs.length - 1) % tabs.length
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? tabs.length - 1
                        : -1;
              if (next >= 0) {
                e.preventDefault();
                setTab(tabs[next]);
                document.getElementById("tab-" + tabs[next])?.focus();
              }
            }}
          >
            {tab === name && (
              <motion.span layoutId="editor-tab" className="tab-indicator" />
            )}
            <span>{name}</span>
          </button>
        ))}
      </div>
      <div
        className={
          "studio editor-grid " + (tab === "Preview" ? "preview-only" : "")
        }
        role="tabpanel"
        id={"panel-" + tab}
        aria-labelledby={"tab-" + tab}
      >
        {tab !== "Preview" && (
          <fieldset disabled={!!busy} className="min-w-0">
            {tab === "Artwork" && (
              <section className="panel composer mb-4">
                <Thumbnail p={p} compose edit={edit} toast={toast} />
              </section>
            )}
            {fields
              .filter((f) => (editorTabs[tab] as readonly string[]).includes(f))
              .map((f, i) => (
                <motion.section
                  key={f}
                  className="panel mb-4"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 4) * 0.035 }}
                >
                  <div className="row">
                    <h3>{labels[f]}</h3>
                    <div className="flex gap-4">
                      <button
                        className="icon-action"
                        title={
                          p.locked.includes(f)
                            ? "Unlock section"
                            : "Lock against generation and reset"
                        }
                        aria-label={"Lock " + labels[f]}
                        aria-pressed={p.locked.includes(f)}
                        onClick={() =>
                          edit({
                            locked: p.locked.includes(f)
                              ? p.locked.filter((x) => x !== f)
                              : [...p.locked, f],
                          })
                        }
                      >
                        {p.locked.includes(f) ? <Lock /> : <LockOpen />}
                      </button>
                      <button
                        className="icon-action"
                        disabled={p.locked.includes(f)}
                        aria-label={"Regenerate " + labels[f]}
                        title={"Regenerate " + labels[f]}
                        onClick={() => refine(f)}
                      >
                        <RefreshCw
                          className={busy === f ? "animate-spin" : ""}
                        />
                      </button>
                      <button
                        className="icon-action"
                        aria-label={"Copy " + labels[f]}
                        title={"Copy " + labels[f]}
                        onClick={() => copy(content(k, f))}
                      >
                        <Copy />
                      </button>
                    </div>
                  </div>
                  {busy === f && <div className="loader" />}
                  {f === "titles" ? (
                    k.titles.map((title, j) => (
                      <div key={j} className="row mt-3 title-row">
                        <button
                          title="Use this title"
                          aria-label={"Use title " + (j + 1) + " in preview"}
                          className="icon-action"
                          aria-pressed={p.selected === j}
                          onClick={() => edit({ selected: j })}
                        >
                          <Heart
                            fill={p.selected === j ? "currentColor" : "none"}
                          />
                        </button>
                        <div className="grow min-w-0">
                          <Grow
                            onKeyDown={(e) => {
                              if (
                                e.key === "Enter" &&
                                !e.nativeEvent.isComposing
                              )
                                e.preventDefault();
                            }}
                            aria-label={"Title " + (j + 1)}
                            value={title}
                            maxLength={100}
                            onChange={(e) =>
                              change(
                                f,
                                k.titles.map((x, index) =>
                                  index === j
                                    ? e.target.value.replace(/[\r\n]+/g, " ")
                                    : x,
                                ),
                              )
                            }
                          />
                          <div className="status">
                            {p.selected === j ? "Selected · " : ""}
                            {j === 0
                              ? p.mode === "live"
                                ? "AI recommendation · "
                                : "Suggested · "
                              : ""}
                            <span
                              className={title.length > 60 ? "over-limit" : ""}
                            >
                              {title.length}/100 · ~60 visible in search
                            </span>
                          </div>
                        </div>
                        <button
                          className="icon-action"
                          aria-label={"Copy title " + (j + 1)}
                          title={"Copy title " + (j + 1)}
                          onClick={() => copy(title)}
                        >
                          <Copy />
                        </button>
                      </div>
                    ))
                  ) : f === "hashtags" ? (
                    <>
                      <div className="flex flex-wrap gap-2 my-4">
                        {k.hashtags.map((h, j) => (
                          <button
                            key={j}
                            className="chip"
                            aria-label={"Remove hashtag " + h}
                            onClick={() =>
                              change(
                                f,
                                k.hashtags.filter((_, n) => n !== j),
                              )
                            }
                          >
                            {h}
                            <X size={13} />
                          </button>
                        ))}
                      </div>
                      <form
                        className="row hashtag-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const t = "#" + tag.replace(/[\s#]/g, "");
                          if (t.length > 1 && !k.hashtags.includes(t)) {
                            change(f, [...k.hashtags, t]);
                            type("");
                          } else toast("Enter a new hashtag");
                        }}
                      >
                        <input
                          aria-label="New hashtag"
                          placeholder="Add hashtag"
                          maxLength={59}
                          value={tag}
                          onChange={(e) => type(e.target.value)}
                        />
                        <button
                          className="icon-action"
                          aria-label="Add hashtag"
                          title="Add hashtag"
                        >
                          <Plus />
                        </button>
                      </form>
                    </>
                  ) : (
                    <>
                      <Grow
                        aria-label={labels[f]}
                        rows={f === "detailed" ? 9 : 3}
                        maxLength={f === "short" ? 600 : 5000}
                        value={content(k, f)}
                        onChange={(e) =>
                          change(
                            f,
                            typeof k[f] === "string"
                              ? e.target.value
                              : e.target.value.split(
                                  f === "tags" ? /,\s?/ : /\n/,
                                ),
                          )
                        }
                      />
                      <div className="status">
                        {content(k, f).length}
                        {f === "detailed"
                          ? "/5000"
                          : f === "short"
                            ? "/600"
                            : ""}{" "}
                        characters
                      </div>
                    </>
                  )}
                </motion.section>
              ))}
          </fieldset>
        )}
        <aside
          className={
            "editor-sidebar " + (tab === "Artwork" ? "artwork-active" : "")
          }
        >
          {tab !== "Preview" && (
            <div className="panel mb-5 director-panel">
              <h3>
                <Sparkles /> Creative director
              </h3>
              {p.mode !== "live" && (
                <p>
                  Offline examples change the title only. Custom AI edits
                  require live generation.
                </p>
              )}
              <select
                aria-label="Direction"
                value={directions.includes(instruction) ? instruction : ""}
                onChange={(e) => set(e.target.value)}
              >
                {directions.map((x) => (
                  <option key={x}>{x}</option>
                ))}
                {p.mode === "live" && (
                  <option value="">Custom instruction</option>
                )}
              </select>
              {p.mode === "live" && (
                <Grow
                  rows={2}
                  maxLength={500}
                  aria-label="Instruction"
                  value={instruction}
                  onChange={(e) => set(e.target.value)}
                />
              )}
              <button
                className="btn mt-3"
                disabled={!!busy || !instruction.trim()}
                onClick={() => refine()}
              >
                {busy === "director" ? "Refining…" : "Preview changes"}
              </button>
              {busy === "director" && <div className="loader" />}
            </div>
          )}
          <div id="preview" className="panel preview">
            <Preview p={p} description={k[length]} />
            <div className="seg">
              {(["short", "detailed"] as const).map((x) => (
                <button
                  key={x}
                  aria-pressed={x === length}
                  onClick={() => choose(x)}
                >
                  {x}
                </button>
              ))}
            </div>
            <label>
              Channel name
              <input
                maxLength={80}
                value={p.channel}
                onChange={(e) => edit({ channel: e.target.value }, "channel")}
              />
            </label>
          </div>
        </aside>
      </div>
      {reset && (
        <StudioDialog
          title="Restore original kit?"
          onClose={() => setReset(false)}
        >
          <p>
            Your unlocked release copy will be replaced with the original. You
            can undo this action.
          </p>
          <div className="row dialog-actions">
            <button className="btn" onClick={() => setReset(false)}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={() => {
                edit({
                  kit: preserve(p.kit, p.original, p.locked),
                  selected: p.locked.includes("titles") ? p.selected : 0,
                });
                setReset(false);
                toast("Original copy restored");
              }}
            >
              Restore original
            </button>
          </div>
        </StudioDialog>
      )}
      {pending && (
        <StudioDialog title="Review changes" onClose={() => show(null)}>
          <div>
            <small>{origin(pending)}</small>

            {!changes.length && <p>No changes suggested.</p>}
            {changes.map((f) => (
              <section key={f} className="review">
                <h3>{labels[f]}</h3>
                <p className="whitespace-pre-wrap">
                  {wordDiff(content(k, f), content(pending.kit, f)).map(
                    ({ kind, text }, i) =>
                      kind === "add" ? (
                        <ins key={i}>{text}</ins>
                      ) : kind === "remove" ? (
                        <del key={i}>{text}</del>
                      ) : (
                        text
                      ),
                  )}
                </p>
                <div className="row">
                  <button className="btn" onClick={() => decide(f, false)}>
                    Discard
                  </button>
                  <button
                    className="btn primary"
                    onClick={() => decide(f, true)}
                  >
                    <Check />
                    Accept
                  </button>
                </div>
              </section>
            ))}
          </div>
        </StudioDialog>
      )}
    </div>
  );
}
