"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

type Pos = { top: number; left: number; below: boolean };

// Measures the trigger and picks above/below so the bubble is never cut off.
function useTipPosition<T extends HTMLElement>(open: boolean) {
  const targetRef = useRef<T | null>(null);
  const [pos, setPos] = useState<Pos | null>(null);

  const place = useCallback(() => {
    const el = targetRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = r.top < 140; // not enough room above -> float below
    const vw = window.innerWidth;
    const left = Math.min(Math.max(r.left + r.width / 2, 128), vw - 128);
    setPos({ top: below ? r.bottom + 8 : r.top - 8, left, below });
  }, []);

  useEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    place();
    const update = () => place();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open, place]);

  return { targetRef: targetRef as RefObject<T | null>, pos };
}

// Rendered into <body> so it floats above every card, strip and section.
function Bubble({ pos, text }: { pos: Pos; text: string }) {
  return createPortal(
    <span
      role="tooltip"
      style={{
        top: pos.top,
        left: pos.left,
        transform: `translate(-50%, ${pos.below ? "0%" : "-100%"})`,
      }}
      className="pointer-events-none fixed z-[100] w-60 rounded-xl bg-ink px-3 py-2 text-xs font-medium leading-relaxed text-white shadow-2xl"
    >
      {text}
    </span>,
    document.body
  );
}

// The visible "?" marker — now a bigger glyph, edge-aware and floating.
export function Hint({ text, label = "What is this?" }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const { targetRef, pos } = useTipPosition<HTMLButtonElement>(open);
  return (
    <>
      <button
        ref={targetRef}
        type="button"
        aria-label={label}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-extrabold text-slate-600 transition-colors hover:bg-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-indigo"
      >
        ?
      </button>
      {open && pos && <Bubble pos={pos} text={text} />}
    </>
  );
}

// Hover-explain ANY element: wrap a word, button, bar or card in <Tip text="...">.
// No question mark needed — the element itself becomes the trigger.
export function Tip({
  text,
  children,
  className = "",
}: {
  text: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const { targetRef, pos } = useTipPosition<HTMLSpanElement>(open);
  return (
    <span
      ref={targetRef}
      className={`inline-flex ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open && pos && <Bubble pos={pos} text={text} />}
    </span>
  );
}