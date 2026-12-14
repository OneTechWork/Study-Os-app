"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { resolveAndSyncLoginRoleAction } from "@/lib/actions/auth-role";
import "@/components/auth/auth-curtain.css";

function formatAuthErrorParam(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/\+/g, " ").trim();
  if (!cleaned) return null;
  if (
    cleaned === "invalid_or_expired_reset_link" ||
    cleaned === "otp_expired" ||
    cleaned.toLowerCase().includes("expired") ||
    cleaned.toLowerCase().includes("invalid")
  ) {
    return "Your password reset link has expired or is invalid. Please request a fresh reset link.";
  }
  return cleaned;
}

export default function ResetPasswordPage() {
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showMobilePassword, setShowMobilePassword] = React.useState(false);
  const [showDesktopPassword, setShowDesktopPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isVerifying, setIsVerifying] = React.useState(true);
  const [hasSession, setHasSession] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);
  const [isUpdating, setIsUpdating] = React.useState(false);
  const [redirectDestination, setRedirectDestination] =
    React.useState<string>("/dashboard");

  const didInitRef = React.useRef(false);

  React.useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;

    let active = true;
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (
        session &&
        (event === "PASSWORD_RECOVERY" ||
          event === "SIGNED_IN" ||
          event === "TOKEN_REFRESHED")
      ) {
        setHasSession(true);
        setError(null);
        setIsVerifying(false);
      }
    });

    async function hydrateRecoverySession() {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(
          window.location.hash.replace(/^#/, ""),
        );

        const urlError =
          hashParams.get("error_description") ??
          hashParams.get("error") ??
          searchParams.get("error_description") ??
          searchParams.get("error");

        if (urlError) {
          window.history.replaceState(null, "", window.location.pathname);
          if (!active) return;
          setError(
            formatAuthErrorParam(urlError) ??
              "Reset link has expired or is invalid. Please request a fresh reset link.",
          );
          setHasSession(false);
          setIsVerifying(false);
          return;
        }

        const hashAccessToken = hashParams.get("access_token");
        const hashRefreshToken = hashParams.get("refresh_token");

        if (hashAccessToken && hashRefreshToken) {
          const { data, error: sessionErr } = await supabase.auth.setSession({
            access_token: hashAccessToken,
            refresh_token: hashRefreshToken,
          });
          window.history.replaceState(null, "", window.location.pathname);
          if (!active) return;

          if (!sessionErr && data.session) {
            setHasSession(true);
            setError(null);
            setIsVerifying(false);
            return;
          }

          setError(
            formatAuthErrorParam(sessionErr?.message ?? null) ??
              "Reset link has expired or is invalid. Please request a new reset link.",
          );
          setHasSession(false);
          setIsVerifying(false);
          return;
        }

        const code = searchParams.get("code");
        if (code) {
          const { data, error: exchangeErr } =
            await supabase.auth.exchangeCodeForSession(code);
          window.history.replaceState(null, "", window.location.pathname);
          if (!active) return;

          if (!exchangeErr && data.session) {
            setHasSession(true);
            setError(null);
            setIsVerifying(false);
            return;
          }

          const msg = exchangeErr?.message ?? "";
          setError(
            msg.toLowerCase().includes("code verifier")
              ? "This reset link was opened in a different browser than where it was requested. Request a new reset link below to open on any device."
              : (formatAuthErrorParam(msg) ??
                  "Reset link has expired or is invalid. Please request a new reset link."),
          );
          setHasSession(false);
          setIsVerifying(false);
          return;
        }

        const tokenHash = searchParams.get("token_hash");
        const otpType =
          (searchParams.get("type") as EmailOtpType | null) ?? "recovery";
        if (tokenHash) {
          const { data, error: otpErr } = await supabase.auth.verifyOtp({
            type: otpType,
            token_hash: tokenHash,
          });
          window.history.replaceState(null, "", window.location.pathname);
          if (!active) return;

          if (!otpErr && data.session) {
            setHasSession(true);
            setError(null);
            setIsVerifying(false);
            return;
          }

          setError(
            formatAuthErrorParam(otpErr?.message ?? null) ??
              "Reset link has expired or is invalid. Please request a new reset link.",
          );
          setHasSession(false);
          setIsVerifying(false);
          return;
        }

        // Standard cookie/session verification when arriving via /auth/callback or client init
        const {
          data: { user },
          error: userErr,
        } = await supabase.auth.getUser();
        if (!active) return;

        if (!userErr && user) {
          setHasSession(true);
          setError(null);
        } else {
          setHasSession(false);
          setError(
            "No active password reset session found. Please open the reset link from your email or request a new one.",
          );
        }
      } catch {
        if (!active) return;
        setHasSession(false);
        setError(
          "Unable to verify your password reset session. Please request a new reset link.",
        );
      } finally {
        if (active) setIsVerifying(false);
      }
    }

    void hydrateRecoverySession();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleUpdatePassword = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isUpdating || isVerifying || !hasSession) return;

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match. Please re-enter carefully.");
      return;
    }

    setError(null);
    setIsUpdating(true);

    try {
      const supabase = createClient();
      const { data, error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setError(
          updateError.message ||
            "Reset session expired. Please request a fresh reset link.",
        );
        setIsUpdating(false);
        return;
      }

      const roleRes = await resolveAndSyncLoginRoleAction().catch(() => null);
      const targetUrl = roleRes?.success
        ? roleRes.redirectTo === "/institute/dashboard"
          ? "/institute/dashboard"
          : "/dashboard"
        : data.user?.app_metadata?.role === "institute" ||
            data.user?.user_metadata?.role === "institute"
          ? "/institute/dashboard"
          : "/dashboard";

      if (targetUrl === "/institute/dashboard") {
        await supabase.auth.refreshSession().catch(() => null);
      }

      setRedirectDestination(targetUrl);
      setIsSuccess(true);
      setIsUpdating(false);

      window.setTimeout(() => {
        window.location.assign(targetUrl);
      }, 1400);
    } catch {
      setError("Network error while updating password. Please try again.");
      setIsUpdating(false);
    }
  };

  return (
    <>
      {/* =================================================================
          1. MOBILE UI (< 768px): Aurora Prism Glass Card
         ================================================================= */}
      <div className="studyos-mobile-entrance relative mx-auto w-full max-w-[390px] md:hidden">
        <div
          aria-hidden="true"
          className="studyos-mobile-aura pointer-events-none absolute -top-14 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-600/35 via-fuchsia-500/25 to-purple-500/30 blur-3xl"
        />

        {/* Floating Decorative Badges */}
        <div className="mb-4 flex items-center justify-between px-1">
          <div className="studyos-float-badge-1 inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200 backdrop-blur-md shadow-[0_0_20px_rgba(139,92,246,0.22)]">
            <KeyRound className="h-3 w-3 text-violet-300" />
            <span>New Credentials</span>
          </div>

          <div className="studyos-float-badge-2 inline-flex items-center gap-1.5 rounded-full border border-purple-400/25 bg-purple-500/10 px-3 py-1 text-[11px] font-medium text-purple-200 backdrop-blur-md shadow-[0_0_20px_rgba(168,85,247,0.2)]">
            <ShieldCheck className="h-3 w-3 text-violet-300" />
            <span>256-Bit Auth</span>
          </div>
        </div>

        {/* Outer Gradient Rim */}
        <div className="relative rounded-[28px] bg-gradient-to-b from-violet-400/55 via-purple-500/25 to-white/10 p-[1.5px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_42px_-10px_rgba(139,92,246,0.42)]">
          <div className="relative overflow-hidden rounded-[26.5px] bg-[#0a0e1d]/92 px-5 pb-6 pt-6 backdrop-blur-2xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-300 to-transparent opacity-80"
            />

            <div className="studyos-panel-slide-right">
              <div className="mb-4">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                  <Sparkles className="h-3 w-3" />
                  <span>Security Update</span>
                </div>
                <h1 className="mt-1 bg-gradient-to-r from-white via-violet-100 to-purple-200 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
                  Set New Password
                </h1>
                <p className="mt-0.5 text-xs text-slate-400">
                  Choose a strong password for your StudyOS account
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-3.5 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              {isVerifying ? (
                <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-violet-400" />
                  <p className="text-xs text-slate-300">
                    Verifying your recovery link...
                  </p>
                </div>
              ) : isSuccess ? (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-emerald-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <p className="font-semibold text-white">
                      Password updated!
                    </p>
                    <p className="mt-0.5 text-emerald-200/85">
                      {redirectDestination === "/institute/dashboard"
                        ? "Taking you to your Institute Command Center..."
                        : "Redirecting you to your StudyOS workspace..."}
                    </p>
                  </div>
                </div>
              ) : !hasSession ? (
                <div className="space-y-3 pt-1">
                  <Link
                    href="/forgot-password"
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.98]"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Request New Reset Link</span>
                  </Link>
                </div>
              ) : (
                <form
                  onSubmit={handleUpdatePassword}
                  className="space-y-3.5"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="m-new-password"
                      className="mb-1.5 block text-[11px] font-medium text-violet-200/90"
                    >
                      New Password (Min. 8 chars)
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-new-password"
                        type={showMobilePassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        disabled={isUpdating}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-10 text-sm text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMobilePassword((v) => !v)}
                        aria-label={
                          showMobilePassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showMobilePassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="m-confirm-password"
                      className="mb-1.5 block text-[11px] font-medium text-violet-200/90"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-confirm-password"
                        type={showMobilePassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        disabled={isUpdating}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {isUpdating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      "Update Password"
                    )}
                  </button>
                </form>
              )}

              <div className="mt-5 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 transition-colors hover:text-violet-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================
          2. DESKTOP UI (>= 768px): Diagonal Curtain Glass Card
         ================================================================= */}
      <div className="studyos-auth-shell hidden md:block">
        <main className="studyos-auth-card">
          <div className="studyos-curved-shape" aria-hidden="true" />

          <section
            className="studyos-form-box login"
            aria-label="Reset password"
          >
            <h1 className="studyos-form-title">New Password</h1>
            <p className="text-xs text-slate-400">
              Create a new password for your StudyOS account
            </p>

            {error && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            {isVerifying ? (
              <div className="mt-8 flex flex-col items-center justify-center gap-2.5 py-4 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-violet-400" />
                <p className="text-xs text-slate-300">
                  Verifying your recovery link...
                </p>
              </div>
            ) : isSuccess ? (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <p className="font-semibold text-white">Password updated!</p>
                  <p className="mt-0.5 text-[11.5px] text-emerald-200/85">
                    {redirectDestination === "/institute/dashboard"
                      ? "Taking you to your Institute Command Center..."
                      : "Taking you back to your dashboard..."}
                  </p>
                </div>
              </div>
            ) : !hasSession ? (
              <div className="mt-4">
                <Link href="/forgot-password" className="studyos-btn-submit">
                  <RefreshCw className="h-4 w-4" />
                  <span>Request New Reset Link</span>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleUpdatePassword} noValidate>
                <div className="studyos-input-box">
                  <input
                    type={showDesktopPassword ? "text" : "password"}
                    id="desktopNewPassword"
                    name="newPassword"
                    placeholder=" "
                    required
                    autoComplete="new-password"
                    disabled={isUpdating}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="!pr-8"
                  />
                  <label htmlFor="desktopNewPassword">
                    New Password (Min. 8 chars)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowDesktopPassword((v) => !v)}
                    aria-label={
                      showDesktopPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-1 bottom-2.5 text-slate-400 transition-colors hover:text-white cursor-pointer"
                  >
                    {showDesktopPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="studyos-input-box">
                  <input
                    type={showDesktopPassword ? "text" : "password"}
                    id="desktopConfirmPassword"
                    name="confirmPassword"
                    placeholder=" "
                    required
                    autoComplete="new-password"
                    disabled={isUpdating}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="!pr-8"
                  />
                  <label htmlFor="desktopConfirmPassword">
                    Confirm Password
                  </label>
                </div>

                <button
                  type="submit"
                  className="studyos-btn-submit"
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Updating...</span>
                    </>
                  ) : (
                    "Update Password"
                  )}
                </button>
              </form>
            )}

            <p className="studyos-switch-row">
              Back to login?
              <Link href="/login" className="studyos-switch-btn">
                Sign In
              </Link>
            </p>
          </section>

          <aside className="studyos-info-content login">
            <h2 className="studyos-accent-heading">
              Fresh
              <br />
              <em>Start!</em>
            </h2>
            <p className="studyos-info-copy">
              Set a strong password and jump right back into your classes and
              tasks.
            </p>
          </aside>
        </main>
      </div>
    </>
  );
}
