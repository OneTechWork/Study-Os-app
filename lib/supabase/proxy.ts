import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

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
  "/auth/login",
  "/auth/register",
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
  const isAuthRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  function redirectWithCookies(targetUrl: URL) {
    const redirectResponse = NextResponse.redirect(targetUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });
    return redirectResponse;
  }

  // 1. Bina login ke Student ya Institute routes kholne par /login bhejein
  if (!user && (isStudentRoute || isInstituteRoute)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirectTo", pathname);
    return redirectWithCookies(loginUrl);
  }

  // 2. Logged-in user ka role check karke sahi dashboard par bhejein
  if (user) {
    const role =
      user.app_metadata?.role === "institute" ? "institute" : "student";
    const homePath =
      role === "institute" ? "/institute/dashboard" : "/dashboard";

    // Login, Register (/register, /register/institute), ya Forgot Password se role dashboard par bhejein
    if (isAuthRoute) {
      const requestedRedirect = searchParams.get("redirectTo");
      const validRedirect =
        requestedRedirect &&
        requestedRedirect.startsWith("/") &&
        !requestedRedirect.startsWith("//") &&
        ((role === "institute" && isInstitutePath(requestedRedirect)) ||
          (role === "student" && isStudentPath(requestedRedirect)))
          ? requestedRedirect
          : homePath;

      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = validRedirect;
      targetUrl.searchParams.delete("redirectTo");
      return redirectWithCookies(targetUrl);
    }

    // Institute account ko Student routes kholne se rokein
    if (role === "institute" && isStudentRoute) {
      const instUrl = request.nextUrl.clone();
      instUrl.pathname = "/institute/dashboard";
      return redirectWithCookies(instUrl);
    }

    // Student account ko Institute routes kholne se rokein
    if (role === "student" && isInstituteRoute) {
      const studentUrl = request.nextUrl.clone();
      studentUrl.pathname = "/dashboard";
      return redirectWithCookies(studentUrl);
    }
  }

  return supabaseResponse;
}
