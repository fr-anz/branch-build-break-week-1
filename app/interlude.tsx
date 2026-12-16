import { useEffect, useRef, useState, type RefObject } from "react";
import { motion, useIsPresent, useReducedMotion } from "motion/react";
import { ArrowRight, Pause, Play } from "lucide-react";
import type { Choice } from "../lib/journey";

export function Interlude({
  choice,
  index,
  total,
  age,
  year,
  finish,
}: {
  choice: Choice;
  index: number;
  total: number;
  age: number;
  year: number;
  finish: RefObject<((skip: boolean) => void) | null>;
}) {
  const present = useIsPresent();
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [reading, setReading] = useState(false);
  const [focused, setFocused] = useState(false);
  const stopped = paused || reading || focused;
  const words = (choice.label + " " + choice.outcome)
    .trim()
    .split(/\s+/).length;
  const remaining = useRef(Math.min(5200, Math.max(3300, 1100 + words * 160)));
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!present || stopped) return;
    const start = performance.now();
    const timer = setTimeout(() => finish.current?.(false), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= performance.now() - start;
    };
  }, [present, stopped, finish]);

  function toggle() {
    setPaused(!stopped);
    setReading(false);
    setFocused(false);
  }
  useEffect(() => {
    if (!present) return;
    function onKey(e: KeyboardEvent) {
      if (e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey)
        return;
      if (e.key.toLowerCase() === "p") toggle();
      else if (e.key === "Escape") finish.current?.(true);
      else if (
        e.key === "ArrowRight" ||
        (["Enter", " "].includes(e.key) &&
          !(e.target instanceof HTMLButtonElement))
      )
        finish.current?.(false);
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <motion.section
      className="interlude"
      inert={!present}
      aria-label={`Path not taken, ${index + 1} of ${total}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.16 : 0.38 }}
      onClick={() => finish.current?.(false)}
    >
      <p className="film-date">
        {year}, age {age}
      </p>
      <div
        className="film-copy"
        onPointerMove={(e) => {
          if (e.pointerType === "mouse") setReading(true);
        }}
        onPointerLeave={() => setReading(false)}
      >
        <p>A path you left behind</p>
        <h2
          ref={heading}
          tabIndex={-1}
          aria-describedby={`path-result-${index}`}
          aria-keyshortcuts="Enter Space ArrowRight"
        >
          {choice.label}
        </h2>
        <p id={`path-result-${index}`}>{choice.outcome}</p>
      </div>
      <div
        className="playback"
        onClick={(e) => {
          if (e.target !== e.currentTarget) e.stopPropagation();
        }}
        onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
        onBlur={() => setFocused(false)}
      >
        <button onClick={toggle} aria-keyshortcuts="P">
          {stopped ? <Play size={15} /> : <Pause size={15} />}
          {stopped ? "Resume" : "Pause"}
        </button>
        <button
          onClick={() => finish.current?.(true)}
          aria-keyshortcuts="Escape"
        >
          Skip <ArrowRight size={16} />
        </button>
      </div>
    </motion.section>
  );
}
