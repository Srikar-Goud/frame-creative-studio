"use client";
import { useState, useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Clapperboard,
  AudioLines,
} from "lucide-react";
import { examples, sample } from "./data";

export function Home({
  start,
  open,
}: {
  start: (index?: number) => void;
  open: (index: number) => void;
}) {
  const [i, set] = useState(0),
    reduce = useReducedMotion(),
    root = useRef<HTMLDivElement>(null);
  const [demo, pick] = useState(0);
  const b = examples[demo],
    kit = sample(b);
  useEffect(() => {
    if (reduce) return;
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
          gsap.utils
            .toArray<HTMLElement>(".reveal")
            .forEach((el) =>
              gsap.from(el, {
                y: 45,
                opacity: 0,
                duration: 0.85,
                scrollTrigger: { trigger: el, start: "top 96%", once: true },
              }),
            );
        }, root);
        cleanup = () => ctx.revert();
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
        <div className="sceneFoot">
          <div className="flex items-center gap-3">
            <button aria-label="Previous scene" onClick={() => set(1 - i)}>
              <ChevronLeft />
            </button>
            <button aria-label="Next scene" onClick={() => set(1 - i)}>
              <ChevronRight />
            </button>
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
      <section id="inside" className="wrap">
        <div className="eyebrow reveal">
          <span className="rule" />
          Inside FRAME
        </div>
        <h2 className="reveal">
          One idea. <em>A full release.</em>
        </h2>
        <div className="grid md:grid-cols-2 gap-5 reveal">
          {examples.map((ex, j) => (
            <button
              key={j}
              aria-pressed={demo === j}
              className="poster"
              onClick={() => pick(j)}
            >
              <img
                loading="lazy"
                src={j ? "/music.webp" : "/film.webp"}
                alt=""
              />
              <span>
                {ex.mode}
                <small>{ex.name}</small>
              </span>
              <ArrowUpRight />
            </button>
          ))}
        </div>
        <div className="pair reveal">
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
        </div>
      </section>
    </div>
  );
}
