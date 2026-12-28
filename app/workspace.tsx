"use client";
import { designFor, type Design } from "./art-model";
import { gallery, galleryKit } from "./gallery";
import { useState, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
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
  Search,
  Music2,
  Clapperboard,
  Sparkles,
  RotateCcw,
  ChevronRight,
  UserRound,
} from "lucide-react";
import { briefIssues, genres, greetingName } from "./ux";
import { newestFirst, migrateDate } from "./ux";
import { clientFields, templates } from "./publishing";
import { readImage, writeImages } from "./images";
import { Thumbnail } from "./artwork";
import { useAccount } from "./use-account";
import { useCloudProjects } from "./use-cloud-projects";
import { Home } from "./home";
import { Editor } from "./editor";
import { StudioDialog } from "./dialog";
import { Retry } from "./controls";
import { workspaceRoute, generationError } from "./ux";
import { blank, examples, sample, Brief, Result, Input } from "./data";

export type Project = Result &
  ReturnType<typeof clientFields> & {
    brief: Brief;
    id: string;
    fav: boolean;
    selected: number;
    original: Result["kit"];
    channel: string;
    image?: string;
    design?: Design;
    updatedAt: number;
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
        <path d="M2 13V3h11" />
        <path d="M23 3h11v10" />
        <path d="M34 23v10H23" />
        <path d="M2 23v10h11" />
        <path d="M12 26V11h13M12 18h10" />
      </svg>
      <span>FRAME</span>
    </span>
  );
}
export default function Page() {
  const [view, setView] = useState("Overview"),
    [light, setLight] = useState(false),
    [guestProjects, storeGuest] = useState<Project[]>([]),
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
  const [help, showHelp] = useState(false);
  const media = useRef(new Map<string, string>());
  const writes = useRef(Promise.resolve());
  const [modal, setModal] = useState<{
    kind: "rename" | "delete" | "clear" | "reset" | "new" | "example";
    id?: string;
  } | null>(null);
  const [retryUntil, retry] = useState(0);
  const [storedDraft, draftSaved] = useState<Brief>();
  const [rename, setRename] = useState("");
  const [menu, setMenu] = useState(false);
  const [cancelRequest, setCancelRequest] = useState<AbortController | null>(
    null,
  );
  const generation = useRef<AbortController | null>(null);
  const activeId = useRef("");
  const dialog = useRef<HTMLDialogElement>(null),
    toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const account = useAccount();
  const owner = account.user?.id || "";
  const cloud = useCloudProjects(account.client, owner);
  const projects = owner ? cloud.projects : guestProjects;
  const store = owner ? cloud.store : storeGuest;
  const [accountOpen, showAccount] = useState(false);
  const previousOwner = useRef("");
  useEffect(() => {
    if (previousOwner.current === owner) return;
    previousOwner.current = owner;
    generation.current?.abort();
    if (owner) setBrief(blank());
    else {
      try {
        const draft = localStorage.getItem("draft");
        setBrief(
          draft ? { ...JSON.parse(draft), length: "Detailed" } : blank(),
        );
      } catch {
        setBrief(blank());
      }
    }
    setModal(null);
    if (!owner && location.hash.startsWith("#Editor")) go("Projects");
  }, [owner]);
  useEffect(() => {
    if (account.error) showAccount(true);
  }, [account.error]);
  const p = projects.find((x) => x.id === id);
  const [attempted, validate] = useState(false);
  const issues = attempted ? briefIssues(brief) : {};
  function validation(field: keyof Brief) {
    return {
      "aria-invalid": !!issues[field],
      "aria-describedby": issues[field] ? "issue-" + field : undefined,
    };
  }
  function feedback(field: keyof Brief) {
    return issues[field] ? (
      <div className="field-error" id={"issue-" + field}>
        {issues[field]}
      </div>
    ) : null;
  }
  const options = genres[brief.mode];
  const [customGenre, customize] = useState(false);
  const other = customGenre || !options.includes(brief.genre);
  const initialPage = useRef(true);
  function replaceBrief(value: Brief) {
    customize(false);
    validate(false);
    setBrief(value);
  }
  function toast(s: string) {
    notify(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => notify(""), 3200);
  }
  const navigation = useRef(0);
  function go(page: string, projectId = "") {
    setMenu(false);
    if (generation.current && page !== "Studio") generation.current.abort();
    palette(false);
    find("");
    fail("");
    const request = ++navigation.current;
    const hash = "#" + page + (projectId ? "/" + projectId : "");
    const change = () => {
      setView(page);
      if (location.hash !== hash) history.pushState(null, "", hash);
      window.scrollTo({ top: 0, behavior: page === view ? "auto" : "instant" });
    };
    if (
      page === view ||
      !document.startViewTransition ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      change();
      return;
    }
    // Capture the outgoing scroll position before replacing the view.
    document.startViewTransition(() => {
      if (request === navigation.current) flushSync(change);
    });
  }
  function start(i = 0, draft?: { name: string; concept: string }) {
    generation.current?.abort();
    validate(false);
    replaceBrief({ ...blank(!!i), ...draft });
    go("Studio");
  }
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const list = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(list)) {
          const restored = await Promise.all(
            list.map(async (old: Project) => {
              const project = { ...clientFields(), ...migrateDate(old) };
              if (!old.image) {
                try {
                  const image = await readImage(old.id);
                  if (image) {
                    media.current.set(old.id, image);
                    project.image = image;
                  }
                } catch {
                  if (active) toast("Thumbnail storage unavailable.");
                }
              }
              return project;
            }),
          );
          if (!active) return;
          storeGuest(restored);
        }
        setLight(document.documentElement.classList.contains("light"));
        activeId.current = localStorage.active || "";
        select(activeId.current);
        if (localStorage.draft)
          setBrief({ ...JSON.parse(localStorage.draft), length: "Detailed" });
      } catch {
        toast("Local storage unavailable or damaged.");
      }
      if (active) {
        route();
        init(true);
      }
    }
    void restore();
    function route() {
      navigation.current++;
      const next = workspaceRoute(location.hash, activeId.current);
      if (next.page !== "Studio") generation.current?.abort();
      if (next.page === "Editor") {
        activeId.current = next.id;
        select(next.id);
      }
      setView(next.page);
      setMenu(false);
    }

    fetch("/api/generate")
      .then((r) => r.json())
      .then((x) => live(x.enabled))
      .catch(() => live(false));
    window.addEventListener("popstate", route);
    window.addEventListener("hashchange", route);
    return () => {
      active = false;
      window.removeEventListener("popstate", route);
      window.removeEventListener("hashchange", route);
      generation.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    let current = true;
    save(false);
    writes.current = writes.current.then(async () => {
      const images = new Map<string, string>();
      const changes = new Map<string, string | undefined>();
      for (const project of guestProjects)
        if (project.image) {
          images.set(project.id, project.image);
          if (media.current.get(project.id) !== project.image)
            changes.set(project.id, project.image);
        }
      for (const id of media.current.keys())
        if (!images.has(id)) changes.set(id, undefined);
      try {
        await writeImages(changes);
        media.current = images;
      } catch {
        toast("Thumbnail storage failed. Changes are unsaved.");
        return;
      }
      try {
        localStorage.setItem(
          key,
          JSON.stringify(
            guestProjects.map(({ image, ...metadata }) => metadata),
          ),
        );
        if (current) save(true);
      } catch {
        toast("Storage full. Download your kit to keep changes.");
      }
    });
    return () => {
      current = false;
    };
  }, [guestProjects, ready]);
  useEffect(() => {
    if (!ready || owner || account.checking) return;
    function flush() {
      try {
        localStorage.draft = JSON.stringify(brief);
        draftSaved(brief);
      } catch {
        toast("Draft storage unavailable.");
      }
    }
    const timer = setTimeout(flush, 400);
    window.addEventListener("pagehide", flush);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
    };
  }, [brief, ready, owner, account.checking]);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.classList.toggle("light", light);
    try {
      localStorage.active = id;
      localStorage.theme = light ? "light" : "dark";
    } catch {
      toast("Preferences could not be saved.");
    }
  }, [light, id, ready]);
  useEffect(() => {
    if (!ready) return;
    document.title =
      (view === "Editor" ? p?.brief.name || "Projects" : view) + " — FRAME";
    const initial = initialPage.current;
    initialPage.current = false;
    if (initial && view === "Overview") return;
    const heading = document.querySelector("main h1") as HTMLElement | null;
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, [view, ready, id, p?.brief.name]);
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (
        e.key === "?" &&
        !document.querySelector("dialog[open]") &&
        !(e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable]",
        )
      ) {
        e.preventDefault();
        showHelp(true);
        return;
      }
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
    store((list) =>
      list.map((x) =>
        x.id === project.id ? { ...project, updatedAt: Date.now() } : x,
      ),
    );
  }
  function open(x: Project) {
    select(x.id);
    activeId.current = x.id;
    go("Editor", x.id);
  }
  function add(x: Project) {
    store((list) => [x, ...list]);
    open(x);
  }
  function create(b: Brief, r: Result, asset?: string) {
    const project: Project = {
      ...r,
      ...clientFields(),
      logTimes: [Date.now()],
      brief: b,
      id: crypto.randomUUID(),
      updatedAt: Date.now(),
      selected: 0,
      original: r.kit,
      fav: false,
      channel: "FRAME Studio",
      logs: [origin(r)],
    };
    if (asset) project.design = { ...designFor(project), asset };
    add(project);
  }
  function demo(i: number) {
    if (account.checking || (owner && !cloud.loaded)) return;
    openSample(examples[i]);
  }
  function openSample(b: Brief, asset?: string) {
    const existing = projects.find(
      (x) => x.mode === "sample" && x.brief.name === b.name,
    );
    if (existing) open(existing);
    else
      create(
        b,
        {
          mode: "sample",
          model: null,
          durationMs: 0,
          kit: asset ? galleryKit(b) : sample(b),
        },
        asset,
      );
  }
  async function request(input: Input, signal?: AbortSignal): Promise<Result> {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(57000)])
        : AbortSignal.timeout(57000),
    });
    const data = await res.json();
    if (res.status === 429)
      retry(
        Date.now() +
          1000 *
            (Number(data.retryAfter || res.headers.get("Retry-After")) || 60),
      );
    else retry(0);
    if (data.error) throw new Error(data.error);
    if (!data.kit) throw new Error("No release kit returned.");
    return data;
  }
  async function generate() {
    if (generation.current) return;
    const controller = new AbortController();
    generation.current = controller;
    setCancelRequest(controller);
    load(true);
    fail("");
    try {
      const r = await request({ brief }, controller.signal);
      if (controller.signal.aborted) return;
      generation.current = null;
      create(brief, r);
      toast(
        r.mode === "live"
          ? "Release kit generated"
          : "Demo kit created • No live AI output",
      );
    } catch (e) {
      if (controller.signal.aborted) return;
      fail(generationError(e));
    } finally {
      generation.current = null;
      setCancelRequest(null);
      load(false);
    }
  }
  const actions = [
    ...pages.map((page) => ({ name: page, run: () => go(page) })),
    {
      name: "Keyboard shortcuts",
      run: () => {
        palette(false);
        showHelp(true);
      },
    },
    ...(account.client
      ? [
          {
            name: "Account",
            run: () => {
              palette(false);
              showAccount(true);
            },
          },
        ]
      : []),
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
  const sorted = newestFirst(projects);
  const samples = gallery.filter(
    ({ brief }) =>
      (filter === "All" || filter === brief.mode) &&
      [brief.name, brief.genre].some((value) =>
        value.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  const shown = sorted.filter(
    (x) =>
      (filter === "All" ||
        filter === x.brief.mode ||
        (filter === "Favorites" && x.fav)) &&
      x.brief.name.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <MotionConfig reducedMotion="user">
      <div className={"app " + (light ? "light" : "")}>
        <a
          className="skip-link"
          href="#main-content"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("main-content")?.focus();
          }}
        >
          Skip to content
        </a>
        <header
          className={
            (home ? "overlay " : "") + (account.client ? "has-account" : "")
          }
        >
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
                aria-current={
                  page === view || (editor && page === "Studio")
                    ? "page"
                    : undefined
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
              <Command />
            </button>
            <button
              className="mobile mobile-menu-button icon-action"
              aria-label="Navigation menu"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Menu />
            </button>
            <button
              title="Toggle theme"
              aria-label="Toggle theme"
              onClick={() => setLight(!light)}
            >
              {light ? <Moon /> : <Sun />}
            </button>
            {account.client && (
              <button
                className="account-trigger"
                aria-label="Account"
                title="Account"
                onClick={() => showAccount(true)}
              >
                <UserRound />
              </button>
            )}
            {home ? (
              <button className="btn glass" onClick={() => go("Studio")}>
                Enter Studio <ArrowUpRight />
              </button>
            ) : (
              <button
                className="btn"
                onClick={() =>
                  view === "Studio" && (brief.name || brief.concept)
                    ? setModal({ kind: "new" })
                    : start()
                }
              >
                <Plus />
                New project
              </button>
            )}
          </div>
        </header>
        {menu && (
          <nav className="mobile-navigation" aria-label="Mobile navigation">
            {pages.map((page) => (
              <button
                key={page}
                aria-current={page === view ? "page" : undefined}
                onClick={() => go(page)}
              >
                {page}
              </button>
            ))}
          </nav>
        )}
        <main id="main-content" tabIndex={-1} key={view}>
          {home ? (
            <Home
              firstName={greetingName(account.user?.user_metadata)}
              go={go}
              start={start}
              open={(index) => {
                if (account.checking || (owner && !cloud.loaded))
                  go("Projects");
                else demo(index);
              }}
            />
          ) : account.checking || (owner && !cloud.loaded) ? (
            <div className="wrap">
              <h1>Projects</h1>
              <p role="status">
                {account.checking ? "Checking account…" : cloud.status}
              </p>
              {!account.checking && (
                <button className="btn" onClick={cloud.retry}>
                  Retry loading
                </button>
              )}
            </div>
          ) : editor ? (
            <Editor
              key={p.id}
              p={p}
              update={update}
              request={request}
              toast={toast}
              saveStatus={
                owner ? cloud.status : saved ? "Saved locally" : "Unsaved"
              }
              retryUntil={retryUntil}
              back={() => {
                replaceBrief({ ...p.brief, length: "Detailed" });
                validate(false);
                go("Studio");
              }}
            />
          ) : view === "Studio" ? (
            <div className="wrap">
              <small>01 / FRAME Studio</small>
              <h1>Creative brief</h1>
              <div className="studio">
                <form
                  noValidate
                  aria-busy={busy}
                  className="panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    validate(true);
                    if (Object.keys(briefIssues(brief)).length) {
                      const form = e.currentTarget;
                      requestAnimationFrame(() =>
                        form
                          .querySelector<HTMLElement>('[aria-invalid="true"]')
                          ?.focus(),
                      );
                      return;
                    }
                    void generate();
                  }}
                >
                  <fieldset disabled={busy}>
                    <label className="template-picker">
                      Start from a template
                      <select
                        value=""
                        onChange={(e) => {
                          const name = e.target.value;
                          replaceBrief(templates[name]);
                          toast(name + " brief loaded");
                        }}
                      >
                        <option value="" disabled>
                          Choose a starting point
                        </option>
                        {Object.keys(templates).map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    </label>
                    <div className="seg">
                      {modes.map((m, i) => (
                        <button
                          type="button"
                          key={m}
                          aria-pressed={brief.mode === m}
                          onClick={() =>
                            brief.mode !== m &&
                            replaceBrief({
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
                        {...validation("name")}
                        value={brief.name}
                        placeholder="Give your project a name"
                        onChange={(e) =>
                          setBrief({ ...brief, name: e.target.value })
                        }
                      />
                      {feedback("name")}
                    </label>
                    <label>
                      Creative concept{" "}
                      <span>{brief.concept.length} / 2000</span>
                      <textarea
                        required
                        maxLength={2000}
                        rows={5}
                        placeholder="Describe the story, sound, or feeling you want to capture…"
                        {...validation("concept")}
                        value={brief.concept}
                        onChange={(e) =>
                          setBrief({ ...brief, concept: e.target.value })
                        }
                      />
                      {feedback("concept")}
                    </label>
                    <button
                      className="link"
                      type="button"
                      onClick={() => {
                        if (brief.name || brief.concept)
                          setModal({ kind: "example" });
                        else {
                          replaceBrief(examples[+(brief.mode === "Music")]);
                          toast("Example brief loaded");
                        }
                      }}
                    >
                      <Sparkles /> Use example brief
                    </button>
                    <div className="grid sm:grid-cols-2 gap-x-5">
                      <label>
                        Genre
                        <select
                          value={other ? "Other" : brief.genre}
                          onChange={(e) => {
                            const custom = e.target.value === "Other";
                            customize(custom);
                            setBrief({
                              ...brief,
                              genre: custom ? "" : e.target.value,
                            });
                          }}
                        >
                          {[...options, "Other"].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                      {other && (
                        <label>
                          Custom genre
                          <input
                            required
                            {...validation("genre")}
                            maxLength={60}
                            value={brief.genre}
                            onChange={(e) =>
                              setBrief({ ...brief, genre: e.target.value })
                            }
                          />
                          {feedback("genre")}
                        </label>
                      )}
                      {(["mood", "language"] as const).map((k, i) => (
                        <label key={k}>
                          {i ? "Content language" : "Mood & tone"}
                          <select
                            value={brief[k]}
                            onChange={(e) =>
                              setBrief({ ...brief, [k]: e.target.value })
                            }
                          >
                            {(i
                              ? [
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
                                  "Telugu",
                                  "Bengali",
                                  "Marathi",
                                  "Urdu",
                                  "Indonesian",
                                  "Turkish",
                                ]
                              : [
                                  "Cinematic",
                                  "Dreamy",
                                  "Dark",
                                  "Emotional",
                                  "Playful",
                                  "Uplifting",
                                  "Minimal",
                                  "Energetic",
                                ]
                            ).map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                    {(["audience", "keywords"] as const).map((k, i) => (
                      <label key={k}>
                        {i ? "Creative keywords (optional)" : "Target audience"}
                        <input
                          {...validation(k)}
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
                        {feedback(k)}
                      </label>
                    ))}
                    <div className="row mt-6">
                      <button
                        type="button"
                        onClick={() => setModal({ kind: "reset" })}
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
                  {busy && (
                    <div className="generation-state" role="status">
                      <div className="loader" />
                      <p>
                        Preparing your release kit. This may take up to a
                        minute.
                      </p>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          cancelRequest?.abort();
                          toast("Stopped waiting. Your brief is preserved.");
                        }}
                      >
                        Cancel waiting
                      </button>
                    </div>
                  )}
                  {error && <p role="alert">{error}</p>}
                  <Retry until={retryUntil} />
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
                          ? "Live AI configured"
                          : "Demo mode"}
                    </small>
                    <p>
                      {enabled
                        ? "Gemini access is verified when a generation succeeds."
                        : enabled === false
                          ? "Preview mode: outputs are local English templates."
                          : "Checking server settings…"}
                    </p>
                    <p>
                      {storedDraft === brief
                        ? "Draft saved locally"
                        : "Draft unsaved"}{" "}
                      · Ctrl / ⌘ + Enter to generate
                    </p>
                  </div>
                  {owner && <p role="status">{cloud.status}</p>}
                  {projects.length > 0 && (
                    <div className="panel mt-5">
                      <small>Recent projects</small>
                      {sorted.slice(0, 4).map((x) => (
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
              <small>{owner ? "Account workspace" : "Local workspace"}</small>
              {owner && <p role="status">{cloud.status}</p>}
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
              {!!shown.length && (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 my-8">
                  {shown.map((x) => (
                    <article className="panel" key={x.id}>
                      <button className="poster" onClick={() => open(x)}>
                        <Thumbnail p={x} />
                        <span>
                          {x.brief.name}
                          <small className="mode-badge">{x.brief.mode}</small>
                        </span>
                        <ArrowUpRight />
                      </button>
                      <p>{origin(x)}</p>
                      <div className="status">
                        {x.updatedAt ? (
                          <time dateTime={new Date(x.updatedAt).toISOString()}>
                            Edited{" "}
                            {new Date(x.updatedAt).toLocaleDateString(
                              undefined,
                              {
                                dateStyle: "medium",
                              },
                            )}
                          </time>
                        ) : (
                          "Edit date unknown"
                        )}
                      </div>
                      <div className="row">
                        {[Star, Pencil, Copy, Trash2].map((Icon, i) => (
                          <button
                            key={i}
                            className="icon-action"
                            aria-label={
                              ["Favorite", "Rename", "Duplicate", "Delete"][i] +
                              " " +
                              x.brief.name
                            }
                            aria-pressed={i === 0 ? x.fav : undefined}
                            title={
                              ["Favorite", "Rename", "Duplicate", "Delete"][i]
                            }
                            onClick={() => {
                              if (i === 0) update({ ...x, fav: !x.fav });
                              if (i === 1) {
                                setRename(x.brief.name);
                                setModal({ kind: "rename", id: x.id });
                              }
                              if (i === 2) {
                                store([
                                  {
                                    ...x,
                                    id: crypto.randomUUID(),
                                    updatedAt: Date.now(),
                                    brief: {
                                      ...x.brief,
                                      name:
                                        x.brief.name.slice(0, 73) + " (copy)",
                                    },
                                  },
                                  ...projects,
                                ]);
                                toast("Project duplicated");
                              }
                              if (i === 3)
                                setModal({ kind: "delete", id: x.id });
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
              )}
              {!shown.length && !samples.length && (
                <motion.div
                  initial={{ y: 8 }}
                  animate={{ y: 0 }}
                  className="panel flex flex-col items-start gap-4"
                >
                  <h3>
                    {projects.length
                      ? "No matching projects"
                      : "Your first release starts here."}
                  </h3>
                  <button className="btn" onClick={() => start()}>
                    New project
                  </button>
                  <button
                    className="btn primary"
                    onClick={() => {
                      query("");
                      filterBy("All");
                    }}
                  >
                    Show all projects
                  </button>
                </motion.div>
              )}
              {!!projects.length && (
                <button
                  onClick={() => {
                    setModal({ kind: "clear" });
                  }}
                >
                  <Trash2 /> Clear history
                </button>
              )}
              {!!samples.length && (
                <section
                  className="example-gallery"
                  aria-labelledby="sample-heading"
                >
                  <div className="row flex-wrap">
                    <h2 id="sample-heading">Sample projects</h2>
                    <button className="btn" onClick={() => start()}>
                      <Plus /> New project
                    </button>
                  </div>
                  <p>
                    Open a sample to edit your own copy. No AI credits needed.
                  </p>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {samples.map(({ brief, asset }) => (
                      <button
                        key={asset}
                        className="poster"
                        onClick={() => openSample(brief, asset)}
                      >
                        <img
                          src={"/library/" + asset + "-thumb.webp"}
                          loading="lazy"
                          alt=""
                        />
                        <span>
                          {brief.name}
                          <small>
                            {brief.mode} · {brief.genre}
                          </small>
                        </span>
                        <ArrowUpRight aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
        {accountOpen && (
          <StudioDialog title="Account" onClose={() => showAccount(false)}>
            {account.error && <p role="alert">{account.error}</p>}
            {account.checking ? (
              <p role="status">Checking session…</p>
            ) : owner ? (
              <div className="account-actions">
                <p>{account.user?.email}</p>
                <p role="status">{cloud.status}</p>
                {cloud.status.includes("failed") ||
                cloud.status.startsWith("Could not") ? (
                  <button className="btn" onClick={cloud.retry}>
                    Retry sync
                  </button>
                ) : null}
                {cloud.loaded &&
                  guestProjects.some(
                    (g) => !projects.some((p) => p.id === g.id),
                  ) && (
                    <button
                      className="btn"
                      onClick={() => cloud.importLocal(guestProjects)}
                    >
                      Import local projects
                    </button>
                  )}
                <button className="btn" onClick={() => void account.signOut()}>
                  Sign out
                </button>
              </div>
            ) : (
              <div className="account-actions">
                <p>Sign in to access your projects on other devices.</p>
                <button
                  className="btn primary"
                  onClick={() => void account.signIn()}
                >
                  Continue with Google
                </button>
              </div>
            )}
          </StudioDialog>
        )}
        {help && (
          <StudioDialog
            title="Keyboard shortcuts"
            onClose={() => showHelp(false)}
          >
            {[
              ["?", "Show shortcuts"],
              ["Ctrl / ⌘ + K", "Command palette"],
              ["Ctrl / ⌘ + Enter", "Generate from the brief"],
              ["Ctrl / ⌘ + S", "Download TXT in the editor"],
              ["Ctrl / ⌘ + Z", "Undo"],
              ["Ctrl / ⌘ + Shift + Z", "Redo"],
              ["← / → · Home / End", "Move between editor tabs"],
              ["Esc", "Close a dialog"],
            ].map(([keys, action]) => (
              <div className="item" key={keys}>
                <kbd>{keys}</kbd>
                {action}
              </div>
            ))}
          </StudioDialog>
        )}
        {modal && (
          <StudioDialog
            title={
              {
                rename: "Rename project",
                delete: "Delete project?",
                clear: "Clear project history?",
                reset: "Reset brief?",
                new: "Start a new project?",
                example: "Replace brief with example?",
              }[modal.kind]
            }
            onClose={() => setModal(null)}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (modal.kind === "rename" && rename.trim())
                  store((list) =>
                    list.map((x) =>
                      x.id === modal.id
                        ? {
                            ...x,
                            updatedAt: Date.now(),
                            brief: { ...x.brief, name: rename.trim() },
                          }
                        : x,
                    ),
                  );
                if (modal.kind === "delete")
                  store((list) => list.filter((x) => x.id !== modal.id));
                if (modal.kind === "clear") store([]);
                if (modal.kind === "reset") {
                  validate(false);
                  replaceBrief(blank(brief.mode === "Music"));
                }
                if (modal.kind === "example")
                  replaceBrief(examples[+(brief.mode === "Music")]);
                if (modal.kind === "new") start();
                setModal(null);
              }}
            >
              {modal.kind === "rename" ? (
                <label>
                  Project name
                  <input
                    autoFocus
                    required
                    maxLength={80}
                    value={rename}
                    onChange={(e) => setRename(e.target.value)}
                  />
                </label>
              ) : (
                <p>
                  {modal.kind === "clear"
                    ? "All projects stored on this device will be removed."
                    : modal.kind === "delete"
                      ? "This project will be removed from this device."
                      : "Your current brief will be replaced."}
                </p>
              )}
              <div className="row dialog-actions">
                <button
                  type="button"
                  autoFocus={modal.kind !== "rename"}
                  className="btn"
                  onClick={() => setModal(null)}
                >
                  Cancel
                </button>
                <button
                  className="btn primary"
                  type="submit"
                  disabled={modal.kind === "rename" && !rename.trim()}
                >
                  {modal.kind === "rename" ? "Save name" : "Confirm"}
                </button>
              </div>
            </form>
          </StudioDialog>
        )}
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
              {message}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
