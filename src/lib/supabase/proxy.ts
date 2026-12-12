import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Pages only for people who are NOT logged in.
const AUTH_ONLY_PAGES = ["/login", "/register", "/forgot-password"];

function isPublic(path: string) {
  return (
    path === "/" ||
    path === "/privacy" ||
    path === "/terms" ||
    AUTH_ONLY_PAGES.includes(path) ||
    path.startsWith("/auth/") ||
    path.startsWith("/.well-known/") ||
    path === "/robots.txt" ||
    path === "/sitemap.xml"
  );
}

// Refreshes the login session on every request and protects private pages.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Keep nothing between createServerClient and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;

    // Machine probes (Chrome DevTools, crawlers) get a quiet 404, never a login redirect.
  if (path.startsWith("/.well-known/")) {
    return NextResponse.json({}, { status: 404 });
  }

  // Not logged in and trying to open a private page -> send to login.
  if (!user && !isPublic(path)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  // Already logged in and opening login/register -> send to dashboard.
  if (user && AUTH_ONLY_PAGES.includes(path)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}
