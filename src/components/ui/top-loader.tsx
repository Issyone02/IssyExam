"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function TopLoader() {
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    // Simulate load time; real navigation happens faster but this covers API fetches
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, [pathname]);

  if (!loading) return null;

  return (
    <div className="fixed left-0 right-0 top-0 z-[9999] h-0.5 bg-brand-indigo/20">
      <div
        className="h-full w-1/2 bg-brand-indigo"
        style={{ animation: "slide-loader 0.8s ease-in-out infinite" }}
      />
    </div>
  );
}