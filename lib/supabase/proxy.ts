import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { resolveAndSyncUserRole } from "@/lib/auth/resolve-role";

const STUDENT_PREFIXES = [
  "/dashboard",
  "/subjects",
  "/timetable",
  "/tasks",
  "/focus",
  "/exams",
  "/analytics",
  "/settings",
  "/vault",
];

const INSTITUTE_PREFIX = "/institute";

const AUTH_ROUTES = [
  "/login",
  "/register",
  "/register/institute",
  "/signup",
  "/auth/login",
  "/auth/register",
  "/institute/login",
  "/institute/register",
];

function isStudentPath(pathname: string) {
  return STUDENT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isInstitutePath(pathname: string) {
  return (
    pathname === INSTITUTE_PREFIX || pathname.startsWith(`${INSTITUTE_PREFIX}/`)
  );
}

function isInstituteAuthPath(pathname: string) {
  return (
    pathname === "/institute/login" ||
    pathname.startsWith("/institute/login/") ||
    pathname === "/institute/register" ||
    pathname.startsWith("/institute/register/")
  );
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  // Check session cookie first to avoid unnecessary network calls on unauthenticated requests
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let user = null;
  if (session) {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  }

  const { pathname, searchParams } = request.nextUrl;

  const isStudentRoute = isStudentPath(pathname);
  const isInstituteRoute = isInstitutePath(pathname);
  const isProtectedInstituteRoute =
    isInstituteRoute && !isInstituteAuthPath(pathname);
  const isAuthRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  const isServerActionRequest =
    request.method !== "GET" || Boolean(request.headers.get("next-action"));

  function redirectWithCookies(targetUrl: URL) {
    const redirectResponse = NextResponse.redirect(targetUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  // 1. Require authentication for Student workspace & protected Institute routes
  if (!user && (isStudentRoute || isProtectedInstituteRoute)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirectTo", pathname);
    return redirectWithCookies(loginUrl);
  }

  // 2. Check Institute ownership + self-heal role and enforce cross-portal protection
  if (user) {
    const { isInstituteOwner, targetHome } = await resolveAndSyncUserRole(
      user,
      supabase,
    );

    if (isAuthRoute && !isServerActionRequest) {
      const requestedRedirect = searchParams.get("redirectTo");
      const validRedirect =
        requestedRedirect &&
        requestedRedirect.startsWith("/") &&
        !requestedRedirect.startsWith("//") &&
        ((isInstituteOwner && isInstitutePath(requestedRedirect)) ||
          (!isInstituteOwner &&
            (isStudentPath(requestedRedirect) ||
              requestedRedirect.startsWith("/join/"))))
          ? requestedRedirect
          : targetHome;

      const parsedTarget = new URL(validRedirect, request.nextUrl.origin);
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = parsedTarget.pathname;
      targetUrl.search = parsedTarget.search;
      return redirectWithCookies(targetUrl);
    }

    if (isInstituteOwner && isStudentRoute && !isServerActionRequest) {
      const instUrl = request.nextUrl.clone();
      instUrl.pathname = "/institute/dashboard";
      return redirectWithCookies(instUrl);
    }

    if (!isInstituteOwner && isProtectedInstituteRoute && !isServerActionRequest) {
      const studentUrl = request.nextUrl.clone();
      studentUrl.pathname = "/dashboard";
      return redirectWithCookies(studentUrl);
    }
  }

  return supabaseResponse;
}