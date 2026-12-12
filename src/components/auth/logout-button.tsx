"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function LogoutButton({
  iconOnly = false,
  className = "",
}: {
  iconOnly?: boolean;
  className?: string;
}) {
  const [loading, setLoading] = useState(false);

  // Safety net: if this button is ever restored from the router cache with a
  // stale busy flag, clear it so it never sticks on "Logging out...".
  useEffect(() => {
    setLoading(false);
  }, []);

  async function handleLogout() {
    setLoading(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      // Hard navigation: a full page load destroys all client state and lets
      // the server see the signed-out cookie, so we land cleanly on the
      // landing page instead of a cached, half-signed-in screen.
      window.location.assign("/");
    }
  }

  if (iconOnly) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={handleLogout}
        disabled={loading}
        aria-label="Log out"
        className={className}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5" />
          <path d="M21 12H9" />
        </svg>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleLogout}
      disabled={loading}
      className={className}
    >
      {loading ? "Logging out..." : "Log out"}
    </Button>
  );
}