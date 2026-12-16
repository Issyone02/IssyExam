"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function TopLoader() {
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 800); // Slightly longer for visibility
    return () => clearTimeout(t);
  }, [pathname]);

  if (!loading) return null;

  return (
    <div className="fixed left-0 right-0 top-0 z-[9999] h-1 bg-brand-indigo/30">
      <div
        className="h-full w-1/3 bg-brand-indigo shadow-[0_0_10px_rgba(99,102,241,0.5)]"
        style={{ animation: "slide-loader 1s ease-in-out infinite" }}
      />
    </div>
  );
}