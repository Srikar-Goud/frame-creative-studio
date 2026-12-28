"use client";
import { useState, useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  ArrowDown,
  ArrowRight,
  Play,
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
          <g style={{ animationDuration: beat + "ms", animationDelay: -n * 173 + "ms" }}>
            <path d="M21 18Q15 4 0 6Q12 8 17 17L22 19Z" />
            <path d="M21 18Q30 1 48 4Q34 6 27 18L23 19Z" />
          </g>
        </svg>
      ))}
    </div>
  );
}

export function Home({
  go,
  start,
  open,
}: {
  go: (page: string) => void;
  start: (index?: number) => void;
  open: (index: number) => void;
}) {
  const [i, set] = useState(0),
    reduce = useReducedMotion(),
    root = useRef<HTMLDivElement>(null);
  const mock = sample(examples[i]);
  const [demo, pick] = useState(0);
  const b = examples[demo],
    kit = sample(b);
  useEffect(() => {
    if (reduce || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
          gsap.from(".story-statement > *", {
            opacity: 0.32,
            stagger: 0.08,
            duration: 0.35,
            ease: "none",
            scrollTrigger: {
              trigger: ".story-statement",
              start: "top 85%",
              end: "bottom 55%",
              scrub: 0.45,
            },
          });
          gsap.from(".story-screen", {
            clipPath: "inset(14% 30% round 24px)",
            ease: "power2.out",
            scrollTrigger: {
              trigger: ".story-screen",
              start: "top 92%",
              end: "center 48%",
              scrub: 0.6,
            },
          });
          gsap.utils.toArray<HTMLElement>(".story-title").forEach((title) =>
            gsap.from(title, {
              y: 38,
              clipPath: "inset(0 0 100% 0)",
              duration: 1,
              ease: "power3.out",
              scrollTrigger: { trigger: title, start: "top 94%", once: true },
            }),
          );
          gsap.utils.toArray<HTMLElement>(".story-process li").forEach((card) =>
            gsap.from(card.querySelectorAll("img"), {
              scale: 1.12,
              ease: "none",
              scrollTrigger: {
                trigger: card,
                start: "top bottom",
                end: "top 20%",
                scrub: 0.45,
              },
            }),
          );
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
    <div ref={root}>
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
          <motion.img
            key={i}
            src={i ? "/music.webp" : "/film.webp"}
            alt=""
            fetchPriority="high"
            initial={{ opacity: 0.4, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.1 }}
          />
          <HeroMotion music={i === 1} />
        </div>
        <div className="shade" />
        <div className="heroText">
          <div className="eyebrow">
            <span className="rule" />
            Creative Intelligence Studio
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
        <motion.article
          key={i}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="sample-card"
          aria-live="polite"
        >
          <small>Sample release kit</small>
          <div>
            <img alt="" src={i ? "/music.webp" : "/film.webp"} />
            <h3>{mock.titles[0]}</h3>
          </div>
          <p>{mock.short.split("\n")[0]}</p>
          <strong>{mock.hashtags.join(" ")}</strong>
        </motion.article>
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
          <button className="credit" onClick={() => open(i)}>
            {i ? <AudioLines /> : <Clapperboard />}
            <span>
              {examples[i].name}
              <small>
                {examples[i].mode} &nbsp; / &nbsp; {examples[i].genre}
              </small>
            </span>
          </button>
        </div>
      </section>
      <section className="frame-story" id="inside" aria-labelledby="story-heading">
        <div className="story-index">03 <span /> The studio</div>
        <h2 id="story-heading" className="story-statement">
          {"You’ve finished the film or mixed the track. Now give people a reason to".split(" ").map((word, n) => (
            <span key={n}>{word} </span>
          ))}
          <em>press play.</em>
        </h2>
        <p className="story-copy">
          FRAME turns your creative brief into a YouTube release kit. Bring a
          scene, a lyric or a rough idea. Leave with a title, artwork and copy
          that fit your release.
        </p>
        <div className="story-screen">
          <img src="/library/stock-house-lights.webp" alt="" loading="lazy" />
        </div>
      </section>

      <section className="frame-story" aria-labelledby="under-heading">
        <div className="story-index">04 <span /> Two creative modes</div>
        <h2 className="story-title" id="under-heading">Under <em>FRAME</em></h2>
        <div className="story-modes">
          {examples.map((ex, j) => (
            <button
              key={ex.mode}
              aria-pressed={demo === j}
              className="poster"
              onClick={() => pick(j)}
            >
              <img loading="lazy" src={j ? "/music.webp" : "/film.webp"} alt="" />
              <span>
                {ex.mode}
                <small>{ex.name}</small>
              </span>
              <ArrowUpRight aria-hidden="true" />
            </button>
          ))}
        </div>
        <motion.div
          className="pair story-sample"
          key={demo}
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42 }}
          aria-live="polite"
        >
          <div>
            <small>01 / Creative concept</small>
            <p>{b.concept}</p>
          </div>
          <div>
            <small>02 / Sample release</small>
            <h3>{kit.titles[0]}</h3>
            <p>{kit.hashtags.join(" ")}</p>
            <button className="btn" onClick={() => open(demo)}>
              Explore sample kit <ArrowRight />
            </button>
          </div>
        </motion.div>
      </section>

      <section className="frame-story" aria-labelledby="process-heading">
        <div className="story-index">06 <span /> How it works</div>
        <h2 className="story-title" id="process-heading">What holds <em>it up</em></h2>
        <ol className="story-process">
          {[
            ["Describe", "Tell FRAME who you’re making this for. A genre, a mood and one vivid detail give the writing a direction.", "open-road"],
            ["Generate", "Compare five titles and two descriptions. See which title FRAME recommends and why, then try it against a thumbnail.", "headliner"],
            ["Refine and export", "Keep the lines you love. Rewrite a section, adjust your artwork and preview the release before you export.", "matinee"],
          ].map(([title, text, image], n) => (
            <li key={title}>
              <div>
                <small>0{n + 1} / 03</small>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
              <figure>
                <img loading="lazy" src={`/library/stock-${image}.webp`} alt="" />
              </figure>
            </li>
          ))}
        </ol>
        <details className="story-kit">
          <summary>What’s in the kit <small>{Object.keys(labels).length} outputs</small></summary>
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

      <footer className="story-footer">
        <div className="frame-story">
          <div className="story-index">09 <span /> Your next release</div>
          <h2 className="story-title">Let’s <em>build.</em></h2>
          <button className="btn primary" onClick={() => start(i)}>
            Create your kit <ArrowUpRight />
          </button>
          <div className="story-links">
            <b>FRAME</b>
            {["Overview", "Studio", "Projects"].map((page) => (
              <button key={page} onClick={() => page === "Overview"
                ? window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" })
                : go(page)}>
                {page}
              </button>
            ))}
          </div>
          <p>Inter, Space Grotesk and Instrument Serif are used under the SIL Open Font License.</p>
        </div>
      </footer>
    </div>
  );
}
