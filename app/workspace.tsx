"use client";
import { useState, useEffect, useRef } from "react";
import { MotionConfig, motion, AnimatePresence } from "motion/react";
import {
  ArrowUpRight,
  Sun,
  Moon,
  Menu,
  X,
  Command,
  Star,
  Plus,
  Trash2,
  Pencil,
  Copy,
  Check,
  Search,
  Music2,
  Clapperboard,
  Sparkles,
  RotateCcw,
  ChevronRight,
} from "lucide-react";
import { Home } from "./home";
import { Editor } from "./editor";
import { blank, examples, sample, Brief, Result, Input } from "./data";

export type Project = Result & {
  brief: Brief;
  id: string;
  fav: boolean;
  selected: number;
  original: Result["kit"];
  channel: string;
  image?: string;
  logs: string[];
};
export function origin(r: Result) {
  return r.mode === "live"
    ? r.model + " · " + (r.durationMs / 1000).toFixed(2) + "s"
    : r.mode === "demo"
      ? "Demo mode · " + r.durationMs + " ms"
      : "Sample project · Offline";
}
const pages = ["Overview", "Studio", "Projects"];
const key = "frame.projects.v1";
const modes = ["Short film", "Music"];
function Logo() {
  return (
    <span className="brand">
      <svg
        viewBox="0 0 36 36"
        width="32"
        height="32"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      >
        <path d="M2 13V3h11m10 0h11v10m0 10v10H23M2 23v10h11M12 26V11h13M12 18h10" />
      </svg>
      FRAME
    </span>
  );
}
export default function Page() {
  const [view, setView] = useState("Overview"),
    [light, setLight] = useState(false),
    [projects, store] = useState<Project[]>([]),
    [id, select] = useState(""),
    [ready, init] = useState(false),
    [saved, save] = useState(false);
  const [brief, setBrief] = useState(blank()),
    [busy, load] = useState(false),
    [message, notify] = useState(""),
    [cmd, palette] = useState(false),
    [search, query] = useState(""),
    [filter, filterBy] = useState("All"),
    [action, find] = useState(""),
    [error, fail] = useState(""),
    [enabled, live] = useState<boolean | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const p = projects.find((x) => x.id === id);
  function toast(s: string) {
    notify(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => notify(""), 3200);
  }
  function go(page: string) {
    palette(false);
    find("");
    fail("");
    setView(page);
    window.scrollTo(0, 0);
    if (location.hash !== "#" + page) history.pushState(null, "", "#" + page);
  }
  function start(i = 0) {
    setBrief(blank(!!i));
    go("Studio");
  }
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(list)) store(list);
      setLight(localStorage.theme === "light");
      select(localStorage.active || "");
      if (localStorage.draft) setBrief(JSON.parse(localStorage.draft));
    } catch {
      toast("Local storage unavailable or damaged.");
    }
    function route() {
      const page = location.hash.slice(1);
      setView([...pages, "Editor"].includes(page) ? page : "Overview");
    }
    route();
    init(true);
    fetch("/api/generate")
      .then((r) => r.json())
      .then((x) => live(x.enabled))
      .catch(() => live(false));
    window.addEventListener("popstate", route);
    return () => window.removeEventListener("popstate", route);
  }, []);
  useEffect(() => {
    if (!ready) return;
    save(false);
    try {
      localStorage.setItem(key, JSON.stringify(projects));
      localStorage.active = id;
      localStorage.theme = light ? "light" : "dark";
      localStorage.draft = JSON.stringify(brief);
      save(true);
    } catch {
      toast("Storage full. Download your kit to keep changes.");
    }
  }, [projects, light, id, ready, brief]);
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (
        !(e.ctrlKey || e.metaKey) ||
        document.querySelector("dialog[open]:not([aria-label=Commands])")
      )
        return;
      if (e.key === "k") {
        e.preventDefault();
        palette((x) => !x);
      }
      if (e.key === "Enter" && view === "Studio" && !cmd) {
        e.preventDefault();
        document.querySelector("form")?.requestSubmit();
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [view, cmd]);
  useEffect(() => {
    if (cmd) {
      dialog.current?.showModal();
      dialog.current?.querySelector("input")?.focus();
    } else {
      dialog.current?.close();
      find("");
    }
  }, [cmd]);
  function update(project: Project) {
    store((list) => list.map((x) => (x.id === project.id ? project : x)));
  }
  function open(x: Project) {
    select(x.id);
    go("Editor");
  }
  function add(x: Project) {
    store((list) => [x, ...list]);
    open(x);
  }
  function create(b: Brief, r: Result) {
    add({
      ...r,
      brief: b,
      id: crypto.randomUUID(),
      selected: 0,
      original: r.kit,
      fav: false,
      channel: "FRAME Studio",
      logs: [origin(r)],
    });
  }
  function demo(i: number) {
    const b = examples[i],
      existing = projects.find(
        (x) => x.mode === "sample" && x.brief.name === b.name,
      );
    if (existing) open(existing);
    else
      create(b, { mode: "sample", model: null, durationMs: 0, kit: sample(b) });
  }
  async function request(input: Input): Promise<Result> {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(57000),
    });
    const data = await res.json();
    if (data.error)
      throw new Error(
        data.error +
          (data.retryAfter ? " Retry in " + data.retryAfter + "s." : ""),
      );
    if (!data.kit) throw new Error("No release kit returned.");
    return data;
  }
  async function generate() {
    if (busy) return;
    load(true);
    fail("");
    try {
      const r = await request({ brief });
      create(brief, r);
      toast(
        r.mode === "live"
          ? "Release kit generated"
          : "Demo kit created • No live AI output",
      );
    } catch (e) {
      fail(
        (e instanceof Error ? e.message : "Connection failed.") +
          " Check your brief or connection and try again.",
      );
    } finally {
      load(false);
    }
  }
  const actions = [
    ...pages.map((page) => ({ name: page, run: () => go(page) })),
    { name: "New project", run: () => start() },
    { name: "Explore sample", run: () => demo(0) },
    {
      name: "Toggle theme",
      run: () => {
        setLight(!light);
        palette(false);
      },
    },
    ...projects.map((x) => ({
      name: "Open " + x.brief.name,
      run: () => open(x),
    })),
  ];
  const home = view === "Overview",
    editor = view === "Editor" && p;
  const shown = projects.filter(
    (x) =>
      (filter === "All" ||
        filter === x.brief.mode ||
        (filter === "Favorites" && x.fav)) &&
      x.brief.name.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <MotionConfig reducedMotion="user">
      <div className={"app " + (light ? "light" : "")}>
        <header className={home ? "overlay" : ""}>
          <button aria-label="FRAME home" onClick={() => go("Overview")}>
            <Logo />
          </button>
          <nav>
            {pages.map((page) => (
              <button
                key={page}
                className={
                  page === view || (editor && page === "Studio") ? "active" : ""
                }
                onClick={() => go(page)}
              >
                {page}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-4">
            <button
              title="Command palette (Ctrl/⌘ K)"
              aria-label="Command palette"
              onClick={() => palette(true)}
            >
              <Command className="desktop" />
              <Menu className="mobile" />
            </button>
            <button
              title="Toggle theme"
              aria-label="Toggle theme"
              onClick={() => setLight(!light)}
            >
              {light ? <Moon /> : <Sun />}
            </button>
            {home ? (
              <button className="btn glass" onClick={() => go("Studio")}>
                Enter Studio <ArrowUpRight />
              </button>
            ) : (
              <button className="btn" onClick={() => start()}>
                <Plus />
                New project
              </button>
            )}
          </div>
        </header>
        <motion.main
          key={view}
          initial={{ opacity: 0.65 }}
          animate={{ opacity: 1 }}
        >
          {home ? (
            <Home start={start} open={demo} />
          ) : editor ? (
            <Editor
              key={p.id}
              p={p}
              update={update}
              request={request}
              toast={toast}
              saved={saved}
              back={() => {
                setBrief(p.brief);
                go("Studio");
              }}
            />
          ) : view === "Studio" ? (
            <div className="wrap">
              <small>01 / Creative brief</small>
              <h1>
                Idea Machine<span>.</span>
              </h1>
              <div className="studio">
                <form
                  className="panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void generate();
                  }}
                >
                  <fieldset disabled={busy}>
                    <div className="seg">
                      {modes.map((m, i) => (
                        <button
                          type="button"
                          key={m}
                          aria-pressed={brief.mode === m}
                          onClick={() =>
                            setBrief({
                              ...brief,
                              mode: examples[i].mode,
                              genre: examples[i].genre,
                            })
                          }
                        >
                          {brief.mode === m && <motion.i layoutId="mode" />}
                          {i ? <Music2 /> : <Clapperboard />}
                          {m}
                        </button>
                      ))}
                    </div>
                    <label>
                      Project name
                      <input
                        required
                        maxLength={80}
                        value={brief.name}
                        placeholder="Give your project a name"
                        onChange={(e) =>
                          setBrief({ ...brief, name: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Creative concept{" "}
                      <span>{brief.concept.length} / 2000</span>
                      <textarea
                        required
                        maxLength={2000}
                        rows={5}
                        placeholder="Describe the story, sound, or feeling you want to capture…"
                        value={brief.concept}
                        onChange={(e) =>
                          setBrief({ ...brief, concept: e.target.value })
                        }
                      />
                    </label>
                    <button
                      className="link"
                      type="button"
                      onClick={() => {
                        setBrief(examples[+(brief.mode === "Music")]);
                        toast("Example brief loaded");
                      }}
                    >
                      <Sparkles /> Use example brief
                    </button>
                    <div className="grid sm:grid-cols-2 gap-x-5">
                      {(["genre", "mood", "language", "length"] as const).map(
                        (k, i) => (
                          <label key={k}>
                            {
                              [
                                "Genre",
                                "Mood & tone",
                                "Content language",
                                "Description length",
                              ][i]
                            }
                            <select
                              value={brief[k]}
                              onChange={(e) =>
                                setBrief({ ...brief, [k]: e.target.value })
                              }
                            >
                              {[
                                brief.mode === "Music"
                                  ? [
                                      "Electronic",
                                      "Pop",
                                      "Hip-hop",
                                      "Ambient",
                                      "Jazz",
                                      "Rock",
                                      "Indie",
                                      "Classical",
                                      "Other",
                                    ]
                                  : [
                                      "Sci-fi",
                                      "Drama",
                                      "Thriller",
                                      "Romance",
                                      "Comedy",
                                      "Documentary",
                                      "Animation",
                                      "Other",
                                    ],
                                [
                                  "Cinematic",
                                  "Dreamy",
                                  "Dark",
                                  "Emotional",
                                  "Playful",
                                  "Uplifting",
                                  "Minimal",
                                  "Energetic",
                                ],
                                [
                                  "English",
                                  "Hindi",
                                  "Spanish",
                                  "French",
                                  "German",
                                  "Japanese",
                                  "Korean",
                                  "Portuguese",
                                  "Arabic",
                                  "Tamil",
                                ],
                                ["Short", "Detailed"],
                              ][i].map((v) => (
                                <option key={v}>{v}</option>
                              ))}
                            </select>
                          </label>
                        ),
                      )}
                    </div>
                    {(["audience", "keywords"] as const).map((k, i) => (
                      <label key={k}>
                        {i ? "Creative keywords (optional)" : "Target audience"}
                        <input
                          required={!i}
                          maxLength={i ? 200 : 160}
                          placeholder={
                            i
                              ? "Analog, nostalgia, slow motion"
                              : "Who is this for?"
                          }
                          value={brief[k]}
                          onChange={(e) =>
                            setBrief({ ...brief, [k]: e.target.value })
                          }
                        />
                      </label>
                    ))}
                    <div className="row mt-6">
                      <button
                        type="button"
                        onClick={() => setBrief(blank(brief.mode === "Music"))}
                      >
                        <RotateCcw />
                        Reset
                      </button>
                      <button className="btn primary" disabled={busy}>
                        <Sparkles />
                        {busy
                          ? "Generating…"
                          : error
                            ? "Retry generation"
                            : "Generate kit"}
                      </button>
                    </div>
                  </fieldset>
                  {busy && <div className="loader" />}
                  {error && <p role="alert">{error}</p>}
                </form>
                <aside>
                  <button
                    className="poster"
                    onClick={() => demo(+(brief.mode === "Music"))}
                  >
                    <img
                      src={
                        brief.mode === "Music" ? "/music.webp" : "/film.webp"
                      }
                      alt=""
                    />
                    <span>
                      Explore sample<small>No API quota used</small>
                    </span>
                    <ArrowUpRight />
                  </button>
                  <div className="panel mt-5">
                    <small>
                      {enabled === null
                        ? "Checking connection"
                        : enabled
                          ? "Gemini routing"
                          : "Demo mode"}
                    </small>
                    <p>
                      {enabled
                        ? "gemini-3.8-flash → gemini-3.5-flash-lite"
                        : enabled === false
                          ? "Live routing unavailable. Demo kits use local English templates."
                          : "Checking server settings…"}
                    </p>
                    <p>
                      {saved ? "Draft saved locally" : "Draft unsaved"} · Ctrl /
                      ⌘ + Enter to generate
                    </p>
                  </div>
                  {projects.length > 0 && (
                    <div className="panel mt-5">
                      <small>Recent projects</small>
                      {projects.slice(0, 4).map((x) => (
                        <button
                          className="item"
                          key={x.id}
                          onClick={() => open(x)}
                        >
                          {x.brief.name}
                          <ChevronRight />
                        </button>
                      ))}
                    </div>
                  )}
                </aside>
              </div>
            </div>
          ) : (
            <div className="wrap">
              <small>Local workspace</small>
              <h1>
                Projects<span>.</span>
              </h1>
              <div className="row flex-wrap">
                <div className="seg">
                  {["All", ...modes, "Favorites"].map((f) => (
                    <button
                      key={f}
                      aria-pressed={filter === f}
                      onClick={() => filterBy(f)}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <input
                  className="search"
                  type="search"
                  aria-label="Search projects"
                  placeholder="Search projects"
                  value={search}
                  onChange={(e) => query(e.target.value)}
                />
              </div>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 my-8">
                {shown.map((x) => (
                  <article className="panel" key={x.id}>
                    <button className="poster" onClick={() => open(x)}>
                      <img
                        loading="lazy"
                        src={
                          x.image ||
                          (x.brief.mode === "Music"
                            ? "/music.webp"
                            : "/film.webp")
                        }
                        alt=""
                      />
                      <span>
                        {x.brief.name}
                        <small>{x.brief.mode}</small>
                      </span>
                      <ArrowUpRight />
                    </button>
                    <p>{origin(x)}</p>
                    <div className="row">
                      {[Star, Pencil, Copy, Trash2].map((Icon, i) => (
                        <button
                          key={i}
                          title={
                            ["Favorite", "Rename", "Duplicate", "Delete"][i]
                          }
                          onClick={() => {
                            if (i === 0) update({ ...x, fav: !x.fav });
                            if (i === 1) {
                              const name = prompt(
                                "Project name",
                                x.brief.name,
                              )?.trim();
                              if (name)
                                update({
                                  ...x,
                                  brief: {
                                    ...x.brief,
                                    name: name.slice(0, 80),
                                  },
                                });
                            }
                            if (i === 2) {
                              store([
                                {
                                  ...x,
                                  id: crypto.randomUUID(),
                                  brief: {
                                    ...x.brief,
                                    name: x.brief.name.slice(0, 73) + " (copy)",
                                  },
                                },
                                ...projects,
                              ]);
                              toast("Project duplicated");
                            }
                            if (i === 3 && confirm("Delete this project?"))
                              store(projects.filter((v) => v.id !== x.id));
                          }}
                        >
                          <Icon
                            fill={i === 0 && x.fav ? "currentColor" : "none"}
                          />
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
              {!shown.length && (
                <motion.div
                  initial={{ y: 8 }}
                  animate={{ y: 0 }}
                  className="panel"
                >
                  <h3>
                    {projects.length
                      ? "No matching projects"
                      : "Your first release starts here."}
                  </h3>
                  <button className="btn primary" onClick={() => demo(0)}>
                    Explore sample
                  </button>
                </motion.div>
              )}
              {!!projects.length && (
                <button
                  onClick={() => {
                    if (
                      confirm("Permanently delete all projects on this device?")
                    )
                      store([]);
                  }}
                >
                  <Trash2 /> Clear history
                </button>
              )}
            </div>
          )}
        </motion.main>
        <dialog
          ref={dialog}
          onCancel={() => palette(false)}
          onClick={(e) => {
            if (e.target === dialog.current) palette(false);
          }}
          aria-label="Commands"
        >
          {cmd && (
            <motion.div
              className="panel"
              initial={{ scale: 0.94 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring" }}
            >
              <div className="row">
                <Search />
                <input
                  autoFocus
                  placeholder="Search commands or projects"
                  value={action}
                  onKeyDown={(e) => {
                    if (e.key === "Enter")
                      e.currentTarget
                        .closest("dialog")
                        ?.querySelector<HTMLButtonElement>(".item")
                        ?.click();
                  }}
                  onChange={(e) => find(e.target.value)}
                />
                <button title="Close" onClick={() => palette(false)}>
                  <X />
                </button>
              </div>
              {actions
                .filter((a) =>
                  a.name.toLowerCase().includes(action.toLowerCase()),
                )
                .map((a, i) => (
                  <button key={i} className="item" onClick={a.run}>
                    {a.name}
                    <ChevronRight />
                  </button>
                ))}
            </motion.div>
          )}
        </dialog>
        <AnimatePresence>
          {message && (
            <motion.div
              role="status"
              className="toast"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <Check />
              {message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
