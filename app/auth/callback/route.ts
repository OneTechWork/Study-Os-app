import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { resolveAndSyncUserRole } from "@/lib/auth/resolve-role";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const authErrorParam =
    searchParams.get("error") ?? searchParams.get("error_description");
  const rawNext = searchParams.get("next");
  const safeExplicitNext =
    typeof rawNext === "string" &&
    rawNext.startsWith("/") &&
    !rawNext.startsWith("//")
      ? rawNext
      : null;

  const isRecoveryFlow =
    type === "recovery" ||
    (safeExplicitNext !== null &&
      (safeExplicitNext === "/reset-password" ||
        safeExplicitNext.startsWith("/reset-password?")));

  const buildErrorRedirect = () =>
    isRecoveryFlow
      ? `${origin}/forgot-password?error=invalid_or_expired_reset_link`
      : `${origin}/login?error=auth_callback_failed`;

  if (authErrorParam) {
    return NextResponse.redirect(buildErrorRedirect());
  }

  const supabase = await createClient();

  async function resolvePostAuthTarget(user: User | null): Promise<string> {
    if (isRecoveryFlow) {
      return "/reset-password";
    }
    if (!user) {
      return safeExplicitNext ?? "/dashboard";
    }

    const { isInstituteOwner, targetHome } = await resolveAndSyncUserRole(
      user,
      supabase,
    );

    if (!safeExplicitNext) {
      return targetHome;
    }

    if (safeExplicitNext.startsWith("/join/")) {
      return isInstituteOwner ? targetHome : safeExplicitNext;
    }

    if (safeExplicitNext.startsWith("/institute")) {
      return isInstituteOwner ? safeExplicitNext : "/dashboard";
    }

    return isInstituteOwner ? targetHome : safeExplicitNext;
  }

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const target = await resolvePostAuthTarget(data.user ?? null);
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
      const target = await resolvePostAuthTarget(data.user ?? null);
      return NextResponse.redirect(`${origin}${target}`);
    }
    return NextResponse.redirect(buildErrorRedirect());
  }

  return NextResponse.redirect(buildErrorRedirect());
}
