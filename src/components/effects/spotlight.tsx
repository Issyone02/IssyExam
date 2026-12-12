"use client";

import { useRef, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { canAnimate } from "./motion";

// A section with a soft light that follows the cursor.
export function Spotlight({
  children,
  className = "",
  style,
  color = "rgba(129, 140, 248, 0.28)",
  size = 560,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  color?: string;
  size?: number;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  function handleMove(e: MouseEvent<HTMLElement>) {
    const section = sectionRef.current;
    const glow = glowRef.current;
    if (!section || !glow || !canAnimate()) return;
    const rect = section.getBoundingClientRect();
    glow.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    glow.style.setProperty("--my", `${e.clientY - rect.top}px`);
    glow.style.opacity = "1";
  }

  function handleLeave() {
    if (glowRef.current) glowRef.current.style.opacity = "0";
  }

  return (
    <section
      ref={sectionRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={`relative overflow-hidden ${className}`}
      style={style}
    >
      <div
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(${size}px circle at var(--mx, 50%) var(--my, 30%), ${color}, transparent 60%)`,
        }}
      />
      <div className="relative">{children}</div>
    </section>
  );
}
