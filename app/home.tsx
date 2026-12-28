"use client";
import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  ArrowDown,
  ArrowRight,
  Play,
  Pause,
  Check,
  Clapperboard,
  AudioLines,
} from "lucide-react";
import { examples, sample, labels } from "./data";

// Relative positions keep the flock together as the hero changes aspect ratio.
const flock = [
  // horizontal offset, vertical offset, scale, wingbeat duration in ms
  [0, 48, 0.85, 760],
  [4, 25, 0.68, 680],
  [7, 68, 1, 820],
  [10, 12, 0.5, 640],
  [13, 48, 0.64, 710],
  [17, 80, 0.78, 800],
  [21, 32, 0.48, 660],
  [25, 61, 0.6, 740],
];

function HeroMotion({ music }: { music: boolean }) {
  if (music)
    return (
      <div className="hero-wave" aria-hidden="true">
        {Array.from({ length: 64 }, (_, n) => (
          <i
            key={n}
            style={{
              height: 22 + ((n * 37 + n * n * 3) % 79) + "%",
              animationDelay: -n * 65 + "ms",
              animationDuration: 1100 + (n % 4) * 90 + "ms",
            }}
          />
        ))}
      </div>
    );

  return (
    <div className="hero-flock" aria-hidden="true">
      {flock.map(([x, y, scale, beat], n) => (
        <svg
          key={n}
          viewBox="0 0 48 32"
          style={{
            left: x + "%",
            top: y + "%",
            transform: `scale(${scale}) rotate(${n % 2 ? -6 : 4}deg)`,
          }}
        >
          <path d="M13 18l4-2q2-3 6 0l5 1 6-1-3 4-7-1q-5 2-7-1Z" />
          <g
            style={{
              animationDuration: beat + "ms",
              animationDelay: -n * 173 + "ms",
            }}
          >
            <path d="M21 18Q15 4 0 6Q12 8 17 17L22 19Z" />
            <path d="M21 18Q30 1 48 4Q34 6 27 18L23 19Z" />
          </g>
        </svg>
      ))}
    </div>
  );
}

const posters = [
  "event-horizon",
  "overdrive",
  "neon-alley",
  "last-light",
  "headliner",
  "lunar-phase",
  "open-road",
  "pulse",
  "matinee",
];
const steps = [
  ["Brief", "A traveler crosses a dying planet to see the last sunset."],
  ["Titles", "The Last Light — a silent sci-fi short"],
  [
    "Artwork",
    "A lone silhouette against a pale sun. Leave room for the title.",
  ],
  [
    "Preview",
    "Check the title and artwork together in search, feed and watch views.",
  ],
  ["Export", "Download the release kit as text, Markdown or JSON."],
];

function StoryBridge({
  target,
  label,
  caption,
}: {
  target: string;
  label: string;
  caption?: string;
}) {
  return (
    <div className="story-bridge">
      {caption && <span>{caption}</span>}
      <div className="story-thread" aria-hidden="true" />
      <button
        aria-label={label}
        onClick={() => {
          const section = document.getElementById(target);
          section?.querySelector("h2")?.focus({ preventScroll: true });
          section?.scrollIntoView({ block: "start" });
        }}
      >
        <ArrowDown size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

function ReelBackground({
  music,
  reduce,
}: {
  music: boolean;
  reduce: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const src = music ? "/reel-music" : "/reel-film";
  useEffect(() => {
    const player = video.current;
    if (!player || reduce) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) player.pause();
      else void player.play().catch(() => {}); // Keep the poster if autoplay is unavailable.
    });
    observer.observe(player);
    return () => {
      observer.disconnect();
      player.pause();
    };
  }, [reduce, src]);
  return (
    <div className="reel-frame" aria-hidden="true">
      <video
        key={src}
        ref={video}
        src={src + ".mp4"}
        poster={src + ".webp"}
        preload="none"
        muted
        loop
        playsInline
      />
    </div>
  );
}

function WorkflowScene({ stage }: { stage: string }) {
  const still = <img src="/film.webp" alt="" loading="lazy" />;
  switch (stage) {
    case "Brief":
      return (
        <div className="brief-lines">
          {[
            "A lone traveler.",
            "A planet in its last hour.",
            "One final sunset.",
          ].map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
      );
    case "Titles":
      return (
        <div className="title-choices">
          <span>Beyond the Horizon</span>
          <strong>
            The Last Light <Check size={16} />
          </strong>
          <span>One Last Sunset</span>
        </div>
      );
    case "Artwork":
      return (
        <div className="cover-reveal">
          {still}
          <em>The Last Light</em>
        </div>
      );
    case "Preview":
      return (
        <div className="screen-preview">
          <div>
            {still}
            <Play fill="currentColor" size={16} />
          </div>
          <div>
            {still}
            <Play fill="currentColor" size={12} />
          </div>
        </div>
      );
    case "Export":
      return (
        <div className="export-scene">
          <span>TXT</span>
          <span>MD</span>
          <span>JSON</span>
          <div>
            <ArrowDown />
            <Check />
          </div>
        </div>
      );
  }
}

function Pipeline({ reduce }: { reduce: boolean }) {
  const [step, select] = useState(0);
  const [paused, pause] = useState(false);
  const playing = !paused && !reduce;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => select((n) => (n + 1) % steps.length),
      3200,
    );
    return () => clearInterval(timer);
  }, [playing]);
  return (
    <div className="pipeline">
      <div className="pipe-bar">
        <span>FRAME / Sample workflow</span>
        {!reduce && (
          <button onClick={() => pause(!paused)}>
            {paused ? <Play /> : <Pause />}
            {paused ? "Play" : "Pause"}
          </button>
        )}
      </div>
      <div className="pipe-grid">
        <div className="pipe-track">
          {steps.map(([name], n) => (
            <button
              key={name}
              aria-pressed={n === step}
              data-complete={n < step}
              onClick={() => {
                select(n);
                pause(true);
              }}
            >
              {name}
              {n < step && <Check />}
            </button>
          ))}
        </div>
        <div className="pipe-detail" key={step}>
          <small>The Last Light</small>
          <h3>{steps[step][0]}</h3>
          <p>{steps[step][1]}</p>
          <div className="workflow-scene" aria-hidden="true">
            <WorkflowScene stage={steps[step][0]} />
          </div>
        </div>
      </div>
      <div className="pipe-bar">
        Step {step + 1} / {steps.length}
      </div>
    </div>
  );
}

export function Home({
  firstName,
  go,
  start,
  open,
}: {
  firstName?: string;
  go: (page: string) => void;
  start: (index?: number, draft?: { name: string; concept: string }) => void;
  open: (index: number) => void;
}) {
  const [i, set] = useState(0),
    [reduce, setReduce] = useState(false),
    root = useRef<HTMLDivElement>(null);
  // Start with the server markup, then follow changes to the system preference.
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const mock = sample(examples[i]);
  const [demo, pick] = useState(0);
  const b = examples[demo],
    kit = sample(b);
  useEffect(() => {
    if (reduce || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    let active = true,
      cleanup = () => {};
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (!active) return;
        gsap.registerPlugin(ScrollTrigger);
        const ctx = gsap.context(() => {
          gsap.to(".scene", {
            yPercent: 12,
            ease: "none",
            scrollTrigger: {
              trigger: ".hero",
              start: "top top",
              end: "bottom top",
              scrub: true,
            },
          });
          gsap.utils.toArray<HTMLElement>(".story-bridge").forEach((bridge) => {
            const line = bridge.querySelector(".story-thread");
            const button = bridge.querySelector("button");
            gsap
              .timeline({
                scrollTrigger: {
                  trigger: bridge,
                  start: "top 97%",
                  end: "bottom 70%",
                  scrub: 0.32,
                },
              })
              .from(line, {
                scaleY: 0,
                transformOrigin: "top",
                ease: "none",
                duration: 0.75,
              })
              .from(button, { y: -10, opacity: 0.35, duration: 0.35 }, "-=.12");
          });
          // Ease out of the photographic sections as the next one comes in.
          for (const [trigger, target] of [
            [".hero", ".hero"],
            [".story-reel", ".reel-stage"],
          ]) {
            gsap.to(target, {
              opacity: 0.16,
              ease: "power1.in",
              scrollTrigger: {
                trigger,
                start: "bottom 68%",
                end: "bottom top",
                scrub: 0.24,
              },
            });
          }
          gsap.from(".reel-deck", {
            yPercent: 10,
            opacity: 0.2,
            ease: "power2.out",
            scrollTrigger: {
              trigger: ".story-reel",
              start: "top bottom",
              end: "top 25%",
              scrub: 0.4,
            },
          });
          gsap.utils.toArray<HTMLElement>(".story-index").forEach((heading) => {
            gsap.from(heading, {
              x: -16,
              opacity: 0.4,
              ease: "power2.out",
              scrollTrigger: {
                trigger: heading,
                start: "top 98%",
                end: "top 73%",
                scrub: 0.28,
              },
            });
          });
          gsap.utils
            .toArray<HTMLElement>(".story-title, .story-process li")
            .forEach((title) =>
              gsap.from(title, {
                y: 32,
                opacity: 0,
                duration: 0.85,
                ease: "power3.out",
                scrollTrigger: { trigger: title, start: "top 96%", once: true },
              }),
            );
          gsap.matchMedia().add("(min-height: 721px)", () => {
            const reel = gsap.timeline({
              scrollTrigger: {
                trigger: ".story-reel",
                start: "top top",
                end: "bottom bottom",
                scrub: 0.55,
              },
            });
            reel.from(
              ".reel-frame",
              { clipPath: "inset(18% 12% round 18px)", duration: 5 },
              0,
            );
            gsap.utils.toArray<HTMLElement>(".reel-card").forEach((card, n) => {
              reel
                .to(
                  card,
                  {
                    scale: 1.5,
                    rotateY: 0,
                    zIndex: 20,
                    duration: 1,
                    ease: "power2.out",
                  },
                  n,
                )
                .to(
                  card,
                  { autoAlpha: 0, scale: 1.9, yPercent: -12, duration: 1 },
                  n + 1,
                );
            });
          });
          gsap.from(".story-footer .frame-story", {
            y: 64,
            ease: "none",
            scrollTrigger: {
              trigger: ".story-footer",
              start: "top bottom",
              end: "bottom bottom",
              scrub: 0.4,
            },
          });
        }, root);
        // The sample and kit disclosure can shift the chapters below them.
        const size = new ResizeObserver(() => ScrollTrigger.refresh());
        if (root.current) size.observe(root.current);
        cleanup = () => {
          size.disconnect();
          ctx.revert();
        };
      },
    );
    return () => {
      active = false;
      cleanup();
    };
  }, [reduce]);
  return (
    <div className="home-story" ref={root}>
      <section
        className="hero"
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" && !reduce)
            e.currentTarget.style.setProperty(
              "--cursor",
              e.clientX + "px " + e.clientY + "px",
            );
        }}
      >
        <div className="scene">
          {["film", "music"].map((scene, index) => (
            <div
              className="hero-layer"
              key={scene}
              data-active={i === index}
              aria-hidden="true"
            >
              <img
                src={"/" + scene + ".webp"}
                alt=""
                fetchPriority={index ? "low" : "high"}
              />
              <HeroMotion music={index === 1} />
            </div>
          ))}
        </div>
        <div className="shade" />
        <div className="heroText">
          <div className="eyebrow">
            <span className="rule" />
            {firstName ? (
              <bdi>Welcome, {firstName}</bdi>
            ) : (
              "Creative Intelligence Studio"
            )}
          </div>
          <h1>
            {["The Idea", "Machine."].map((word, j) => (
              <span key={j}>
                <motion.span
                  initial={{ y: "95%" }}
                  animate={{ y: 0 }}
                  transition={{
                    duration: 0.7,
                    delay: j * 0.08,
                    ease: [0.2, 0.7, 0.2, 1],
                  }}
                >
                  {j ? <em>{word}</em> : word}
                </motion.span>
              </span>
            ))}
          </h1>
          <p>
            Turn your film or music concept into a complete,
            <br className="desktop" /> release-ready YouTube kit with AI.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <button
              className="btn primary"
              onClick={() => start(i)}
              onPointerMove={(e) => {
                if (e.pointerType === "mouse" && !reduce)
                  e.currentTarget.style.transform =
                    "translate(" +
                    (e.nativeEvent.offsetX - e.currentTarget.offsetWidth / 2) *
                      0.055 +
                    "px, 0)";
              }}
              onPointerLeave={(e) => (e.currentTarget.style.transform = "")}
            >
              Enter Studio <ArrowUpRight />
            </button>
            <button className="sample" onClick={() => open(i)}>
              <span>
                <Play size={13} fill="currentColor" />
              </span>
              Explore sample
            </button>
          </div>
        </div>
        <button
          className="sample-card"
          onClick={() => open(i)}
          aria-label={"Explore sample kit for " + examples[i].name}
        >
          <motion.span
            key={i}
            className="sample-content"
            aria-live="polite"
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48 }}
          >
            <small>
              Sample release kit <ArrowUpRight size={16} />
            </small>
            <span className="sample-heading">
              <img alt="" src={i ? "/music.webp" : "/film.webp"} />
              <span className="sample-title">{mock.titles[0]}</span>
            </span>
            <span className="sample-meta">
              {i ? <AudioLines size={16} /> : <Clapperboard size={16} />}{" "}
              {examples[i].mode} · {examples[i].genre}
            </span>
            <span className="sample-description">{mock.hook}</span>
            <span className="sample-reveal">
              <span>{examples[i].concept}</span>
            </span>
            <strong>{mock.hashtags.join(" ")}</strong>
          </motion.span>
        </button>
        <div className="sceneFoot">
          <div className="flex items-center gap-3">
            {["Film", "Music"].map((name, j) => (
              <button key={name} aria-pressed={i === j} onClick={() => set(j)}>
                {j ? <AudioLines /> : <Clapperboard />}
                {name}
              </button>
            ))}
            <b>0{i + 1}</b>
            <span className="track">
              <motion.i animate={{ x: i ? "100%" : "0%" }} />
            </span>
            02
          </div>
          <a href="#inside">
            <ArrowDown size={15} /> Scroll to explore
          </a>
        </div>
      </section>
      <StoryBridge target="inside" label="Explore the studio" />
      <section
        className="frame-story"
        id="inside"
        aria-labelledby="story-heading"
      >
        <div className="story-index">The studio</div>
        <div className="story-split">
          <h2 tabIndex={-1} id="story-heading" className="story-title">
            You made it.
            <br />
            Now get it <em>seen.</em>
          </h2>
          <p>
            FRAME turns your film or music brief into a YouTube release kit.
            Find the right title, design the thumbnail and write the words that
            bring people to your work.
          </p>
        </div>
      </section>

      <StoryBridge
        target="reel"
        label="Explore Under FRAME"
        caption="Two modes. One studio."
      />
      <section id="reel" className="story-reel" aria-labelledby="under-heading">
        <div className="reel-stage">
          <ReelBackground music={demo === 1} reduce={reduce} />
          <div className="reel-deck" aria-hidden="true">
            {posters.map((name, n) => (
              <div
                className="reel-card"
                key={name}
                style={{ left: n * 10 + "%", bottom: n * 8 + "%" }}
                onPointerMove={(event) => {
                  if (reduce || event.pointerType !== "mouse") return;
                  const card = event.currentTarget;
                  const box = card.getBoundingClientRect();
                  const x = (event.clientX - box.left) / box.width - 0.5;
                  const y = (event.clientY - box.top) / box.height - 0.5;
                  card.style.setProperty("--tilt-x", -y * 22 + "deg");
                  card.style.setProperty("--tilt-y", x * 26 + "deg");
                  card.style.setProperty(
                    "--shine",
                    (x + 0.5) * 100 + "% " + (y + 0.5) * 100 + "%",
                  );
                }}
              >
                <div className="reel-face">
                  <img
                    loading="lazy"
                    src={"/library/stock-" + name + ".webp"}
                    alt=""
                  />
                  <span>{name.replaceAll("-", " ")}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="frame-story">
            <h2 tabIndex={-1} className="story-index" id="under-heading">
              Under FRAME
            </h2>
            <div className="reel-modes">
              {examples.map((ex, j) => (
                <button
                  key={ex.mode}
                  aria-pressed={demo === j}
                  onClick={() => pick(j)}
                >
                  {ex.mode}
                </button>
              ))}
            </div>
            <motion.div
              key={demo}
              aria-live="polite"
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h3>{b.name}</h3>
              <p>{b.concept}</p>
              <small>Sample title</small>
              <strong>{kit.titles[0]}</strong>
              <button className="btn" onClick={() => open(demo)}>
                Explore sample kit <ArrowRight />
              </button>
            </motion.div>
          </div>
        </div>
      </section>

      <StoryBridge target="workflow" label="Explore the release workflow" />
      <section
        id="workflow"
        className="frame-story"
        aria-labelledby="process-heading"
      >
        <div className="story-index">What holds it up</div>
        <h2 tabIndex={-1} className="story-title" id="process-heading">
          From first idea
          <br />
          to <em>release day.</em>
        </h2>
        <ol className="story-process">
          <li>
            <h3>Describe</h3>
            <p>
              Start with a scene, a lyric or a rough idea. Add the mood and the
              audience you have in mind.
            </p>
          </li>
          <li>
            <h3>Generate</h3>
            <p>
              Compare five titles, see why one stands out and choose between
              short and detailed descriptions.
            </p>
          </li>
          <li>
            <h3>Refine and export</h3>
            <p>
              Lock the lines you love, edit the artwork and preview your release
              before you download the kit.
            </p>
          </li>
        </ol>
        <Pipeline reduce={reduce} />
        <details className="story-kit">
          <summary>
            What’s in the kit{" "}
            <small>{Object.keys(labels).length} outputs</small>
          </summary>
          <ul>
            {Object.values(labels).map((label, n) => (
              <li key={label}>
                <small>{String(n + 1).padStart(2, "0")}</small>
                {label}
              </li>
            ))}
          </ul>
        </details>
        <p className="story-note">
          Text generation uses your brief, current copy and requested edits.
          Uploaded images stay in your browser.
        </p>
      </section>

      <StoryBridge target="build" label="Start your brief" />
      <footer id="build" className="story-footer">
        <div className="frame-story">
          <div className="story-index">Let’s build</div>
          <div className="story-contact">
            <h2 tabIndex={-1} className="story-title">
              What are you
              <br />
              <em>releasing?</em>
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                start(Number(fields.get("mode")), {
                  name: String(fields.get("name")).trim(),
                  concept: String(fields.get("concept")).trim(),
                });
              }}
            >
              <label>
                Project name
                <input name="name" maxLength={80} placeholder="Working title" />
              </label>
              <label>
                Format
                <select name="mode" defaultValue="0">
                  {examples.map((ex, n) => (
                    <option key={ex.mode} value={n}>
                      {ex.mode}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Creative concept
                <textarea
                  name="concept"
                  maxLength={2000}
                  rows={4}
                  placeholder="Describe a scene, a sound or an idea…"
                />
              </label>
              <button className="btn primary">
                Continue in Studio <ArrowUpRight />
              </button>
            </form>
          </div>
          <div className="story-links">
            <b>FRAME</b>
            {["Overview", "Studio", "Projects"].map((page) => (
              <button
                key={page}
                onClick={() =>
                  page === "Overview"
                    ? window.scrollTo({
                        top: 0,
                        behavior: reduce ? "instant" : "smooth",
                      })
                    : go(page)
                }
              >
                {page}
              </button>
            ))}
          </div>
          <p>
            Inter, Space Grotesk and Instrument Serif are used under the SIL
            Open Font License.
          </p>
        </div>
      </footer>
    </div>
  );
}
