"use client";

import { useRouter } from "next/navigation";

export function BackButton() {
  const router = useRouter();

  function goBack() {
    // If there's history to go back to, use it. Otherwise, fall back to home.
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  return (
    <button
      type="button"
      onClick={goBack}
      className="inline-flex items-center gap-1 text-sm font-semibold text-brand-indigo hover:underline"
    >
      <span>&larr;</span> Go back
    </button>
  );
}