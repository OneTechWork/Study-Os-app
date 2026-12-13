import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const authErrorParam =
    searchParams.get("error") ?? searchParams.get("error_description");
  const rawNext = searchParams.get("next");
  const hasExplicitNext =
    typeof rawNext === "string" &&
    rawNext.startsWith("/") &&
    !rawNext.startsWith("//");

  const isRecoveryFlow =
    type === "recovery" || (hasExplicitNext && rawNext === "/reset-password");

  const buildErrorRedirect = () =>
    isRecoveryFlow
      ? `${origin}/forgot-password?error=invalid_or_expired_reset_link`
      : `${origin}/login?error=auth_callback_failed`;

  if (authErrorParam) {
    return NextResponse.redirect(buildErrorRedirect());
  }

  const supabase = await createClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const target = hasExplicitNext
        ? rawNext
        : type === "recovery"
          ? "/reset-password"
          : data.user?.app_metadata?.role === "institute"
            ? "/institute/dashboard"
            : "/dashboard";
      return NextResponse.redirect(`${origin}${target}`);
    }
    return NextResponse.redirect(buildErrorRedirect());
  }

  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      const target = hasExplicitNext
        ? rawNext
        : type === "recovery"
          ? "/reset-password"
          : data.user?.app_metadata?.role === "institute"
            ? "/institute/dashboard"
            : "/dashboard";
      return NextResponse.redirect(`${origin}${target}`);
    }
    return NextResponse.redirect(buildErrorRedirect());
  }

  return NextResponse.redirect(buildErrorRedirect());
}
