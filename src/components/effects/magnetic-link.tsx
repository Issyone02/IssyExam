"use client";

import Link from "next/link";
import { useRef, type MouseEvent, type ReactNode } from "react";
import { canAnimate } from "./motion";

// A link that leans toward the cursor while you hover over it.
export function MagneticLink({
  href,
  children,
  className = "",
  wrapperClassName = "inline-block",
  strength = 0.35,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  wrapperClassName?: string;
  strength?: number;
}) {
  const linkRef = useRef<HTMLAnchorElement>(null);

  function handleMove(e: MouseEvent<HTMLSpanElement>) {
    const link = linkRef.current;
    if (!link || !canAnimate()) return;
    // Measure the wrapper (it never moves) so the effect stays smooth.
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    link.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function handleLeave() {
    if (linkRef.current) linkRef.current.style.transform = "";
  }

  return (
    <span className={wrapperClassName} onMouseMove={handleMove} onMouseLeave={handleLeave}>
      <Link
        ref={linkRef}
        href={href}
        className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
      >
        {children}
      </Link>
    </span>
  );
}
