"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MapPin,
  RefreshCw,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  cleanupUnverifiedSignupAction,
  completeInstituteRegistrationAction,
} from "@/lib/actions/auth-role";
import "./auth-curtain.css";

export function InstituteRegisterCard() {
  const [showMobilePassword, setShowMobilePassword] = React.useState(false);

  // Institute Register State
  const [instituteName, setInstituteName] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [subjects, setSubjects] = React.useState("");
  const [city, setCity] = React.useState("");
  const [regEmail, setRegEmail] = React.useState("");
  const [regPassword, setRegPassword] = React.useState("");
  const [regError, setRegError] = React.useState<string | null>(null);
  const [isRegistering, setIsRegistering] = React.useState(false);

  // OTP Verification State
  const [pendingEmail, setPendingEmail] = React.useState<string | null>(null);
  const [otpCode, setOtpCode] = React.useState("");
  const [otpInfo, setOtpInfo] = React.useState<string | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = React.useState(false);
  const [isResendingOtp, setIsResendingOtp] = React.useState(false);

  const handleRegisterSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isRegistering) return;

    const trimmedInstitute = instituteName.trim();
    const trimmedName = fullName.trim();
    const trimmedEmail = regEmail.trim().toLowerCase();
    const trimmedSubjects = subjects.trim();
    const trimmedCity = city.trim();

    if (trimmedInstitute.length < 2) {
      setRegError("Enter your coaching or institute name.");
      return;
    }

    if (trimmedName.length < 2) {
      setRegError("Enter the teacher or founder's full name.");
      return;
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setRegError("Please enter a valid email address.");
      return;
    }

    if (regPassword.length < 8) {
      setRegError("Password must be at least 8 characters long.");
      return;
    }

    setRegError(null);
    setOtpInfo(null);
    setIsRegistering(true);

    try {
      await cleanupUnverifiedSignupAction(trimmedEmail).catch(() => null);
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password: regPassword,
        options: {
          emailRedirectTo:
            typeof window !== "undefined"
              ? `${window.location.origin}/auth/callback?next=${encodeURIComponent("/institute/dashboard")}`
              : undefined,
          data: {
            role: "institute",
            full_name: trimmedName,
            institute_name: trimmedInstitute,
            coaching_type: "Coaching Institute",
            subjects: trimmedSubjects || null,
            city: trimmedCity || null,
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes("already registered")) {
          setRegError("Account already exists. Please sign in instead.");
        } else {
          setRegError(error.message);
        }
        setIsRegistering(false);
        return;
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setRegError("Account already exists. Please sign in instead.");
        setIsRegistering(false);
        return;
      }

      if (!data.session) {
        setPendingEmail(trimmedEmail);
        setIsRegistering(false);
        return;
      }

      const setupRes = await completeInstituteRegistrationAction({
        fullName: trimmedName,
        instituteName: trimmedInstitute,
        coachingType: "Coaching Institute",
        subjects: trimmedSubjects || null,
        city: trimmedCity || null,
      });

      if (!setupRes.success) {
        setRegError(
          setupRes.error ||
            "Account created, but institute setup could not finish. Please sign in to complete setup.",
        );
        setIsRegistering(false);
        return;
      }

      await supabase.auth.refreshSession().catch(() => null);
      window.location.assign("/institute/dashboard");
    } catch {
      setRegError("Network error during registration. Please try again.");
      setIsRegistering(false);
    }
  };

  const handleVerifyOtp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pendingEmail || isVerifyingOtp) return;

    const cleanToken = otpCode.replace(/\s+/g, "");
    if (!/^\d{6,8}$/.test(cleanToken)) {
      setRegError("Enter the 6-digit numeric OTP sent to your email.");
      return;
    }

    setRegError(null);
    setOtpInfo(null);
    setIsVerifyingOtp(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.verifyOtp({
        email: pendingEmail,
        token: cleanToken,
        type: "signup",
      });

      if (error) {
        setRegError(
          error.message || "Invalid or expired OTP code. Please try again.",
        );
        setIsVerifyingOtp(false);
        return;
      }

      const setupRes = await completeInstituteRegistrationAction({
        fullName: fullName.trim(),
        instituteName: instituteName.trim(),
        coachingType: "Coaching Institute",
        subjects: subjects.trim() || null,
        city: city.trim() || null,
      });

      if (!setupRes.success) {
        setRegError(
          setupRes.error ||
            "Email verified, but institute setup could not finish. Please sign in to complete setup.",
        );
        setIsVerifyingOtp(false);
        return;
      }

      await supabase.auth.refreshSession().catch(() => null);
      window.location.assign("/institute/dashboard");
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Network error while verifying OTP. Please try again.";
      setRegError(message);
      setIsVerifyingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingEmail || isResendingOtp) return;

    setRegError(null);
    setOtpInfo(null);
    setIsResendingOtp(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
      });

      if (error) {
        setRegError(error.message);
      } else {
        setOtpInfo("A fresh 6-digit code has been sent to your email.");
      }
    } catch {
      setRegError("Unable to resend OTP right now.");
    } finally {
      setIsResendingOtp(false);
    }
  };

  return (
    <>
      {/* =================================================================
1. DEDICATED MOBILE UI (< 768px): Aurora Prism Glass (Exact Match)
         ================================================================= */}
      <div className="studyos-mobile-entrance relative mx-auto w-full max-w-[390px] md:hidden">
        <div
          aria-hidden="true"
          className="studyos-mobile-aura pointer-events-none absolute -top-14 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-600/35 via-fuchsia-500/25 to-purple-500/30 blur-3xl"
        />

        {/* Floating Decorative Institute Badges Above Card */}
        <div className="mb-4 flex items-center justify-between px-1">
          <div className="studyos-float-badge-1 inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200 backdrop-blur-md shadow-[0_0_20px_rgba(139,92,246,0.22)]">
            <Users className="h-3 w-3 text-violet-300" />
            <span>Batch Sync</span>
          </div>

          <div className="studyos-float-badge-2 inline-flex items-center gap-1.5 rounded-full border border-purple-400/25 bg-purple-500/10 px-3 py-1 text-[11px] font-medium text-purple-200 backdrop-blur-md shadow-[0_0_20px_rgba(168,85,247,0.2)]">
            <Building2 className="h-3 w-3 text-violet-300" />
            <span>Institute OS</span>
          </div>
        </div>

        {/* Outer Gradient Rim */}
        <div className="relative rounded-[28px] bg-gradient-to-b from-violet-400/55 via-purple-500/25 to-white/10 p-[1.5px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_42px_-10px_rgba(139,92,246,0.42)]">
          <div className="relative overflow-hidden rounded-[26.5px] bg-[#0a0e1d]/92 px-5 pb-6 pt-6 backdrop-blur-2xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-300 to-transparent opacity-80"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-purple-600/25 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-violet-500/15 blur-2xl"
            />

            {pendingEmail ? (
              /* MOBILE OTP VERIFICATION VIEW */
              <div key="m-inst-otp" className="studyos-panel-slide-right">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-violet-400/40 bg-violet-500/20 text-violet-200 shadow-[0_0_20px_rgba(139,92,246,0.35)]">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Verify Institute OTP
                    </h2>
                    <p className="truncate text-xs text-slate-400">
                      Code sent to{" "}
                      <span className="font-mono text-violet-300">
                        {pendingEmail}
                      </span>
                    </p>
                  </div>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="mt-3.5 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{regError}</span>
                  </div>
                )}

                {otpInfo && (
                  <div
                    role="status"
                    className="mt-3.5 flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{otpInfo}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="m-inst-otp"
                      className="block text-xs font-medium text-violet-200/90"
                    >
                      6-Digit Verification Code
                    </label>
                    <input
                      id="m-inst-otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      required
                      disabled={isVerifyingOtp}
                      value={otpCode}
                      onChange={(e) =>
                        setOtpCode(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="123456"
                      className="mt-2 h-12 w-full rounded-2xl border border-violet-400/30 bg-white/[0.04] px-3 text-center font-mono text-xl font-bold tracking-[0.35em] text-white placeholder:text-slate-600 focus:border-violet-400 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifyingOtp}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/40 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_0_25px_rgba(139,92,246,0.5)] transition-transform duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {isVerifyingOtp ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      "Verify & Launch Institute"
                    )}
                  </button>
                </form>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isResendingOtp}
                    className="inline-flex items-center gap-1.5 font-semibold text-violet-300 hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isResendingOtp ? "animate-spin" : ""}`}
                    />
                    <span>{isResendingOtp ? "Sending..." : "Resend OTP"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPendingEmail(null);
                      setOtpCode("");
                      setRegError(null);
                      setOtpInfo(null);
                    }}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    Change email
                  </button>
                </div>
              </div>
            ) : (
              /* MOBILE INSTITUTE REGISTER VIEW */
              <div key="m-inst-reg" className="studyos-panel-slide-right">
                <div className="mb-4">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                    <Sparkles className="h-3 w-3" />
                    <span>For Teachers &amp; Coaching</span>
                  </div>
                  <h2 className="mt-1 bg-gradient-to-r from-white via-violet-100 to-purple-200 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
                    Register Institute
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Connect students, assign homework &amp; track live progress
                  </p>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="mb-3.5 flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    <span>{regError}</span>
                  </div>
                )}

                <form
                  onSubmit={handleRegisterSubmit}
                  className="space-y-3"
                  noValidate
                >
                  <div>
                    <label
                      htmlFor="m-inst-name"
                      className="mb-1 block text-[11px] font-medium text-violet-200/90"
                    >
                      Institute / Coaching Name
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-inst-name"
                        type="text"
                        required
                        disabled={isRegistering}
                        value={instituteName}
                        onChange={(e) => setInstituteName(e.target.value)}
                        placeholder="e.g. Apex Science Academy"
                        className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-3.5 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-2.5">
                    <div className="col-span-3">
                      <label
                        htmlFor="m-inst-teacher"
                        className="mb-1 block text-[11px] font-medium text-violet-200/90"
                      >
                        Teacher / Founder
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-violet-300/75" />
                        <input
                          id="m-inst-teacher"
                          type="text"
                          required
                          disabled={isRegistering}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your name"
                          className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-8 pr-2.5 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="col-span-2">
                      <label
                        htmlFor="m-inst-city"
                        className="mb-1 block text-[11px] font-medium text-violet-200/90"
                      >
                        City (Opt.)
                      </label>
                      <div className="relative">
                        <MapPin className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-violet-300/75" />
                        <input
                          id="m-inst-city"
                          type="text"
                          disabled={isRegistering}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Ratlam"
                          className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-8 pr-2 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="m-inst-subjects"
                      className="mb-1 block text-[11px] font-medium text-violet-200/90"
                    >
                      Subjects Taught (Opt.)
                    </label>
                    <div className="relative">
                      <BookOpen className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-inst-subjects"
                        type="text"
                        disabled={isRegistering}
                        value={subjects}
                        onChange={(e) => setSubjects(e.target.value)}
                        placeholder="Physics, Chemistry, Maths"
                        className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-3.5 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="m-inst-email"
                      className="mb-1 block text-[11px] font-medium text-violet-200/90"
                    >
                      Official Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-inst-email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={isRegistering}
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="institute@example.com"
                        className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-3.5 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="m-inst-password"
                      className="mb-1 block text-[11px] font-medium text-violet-200/90"
                    >
                      Password (Min. 8 chars)
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/75" />
                      <input
                        id="m-inst-password"
                        type={showMobilePassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        disabled={isRegistering}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min. 8 characters"
                        className="h-10 w-full rounded-2xl border border-white/10 bg-white/[0.04] pl-10 pr-10 text-xs text-white placeholder:text-slate-500 transition-all duration-200 focus:border-violet-400/70 focus:bg-violet-500/[0.08] focus:outline-none"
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

                  <button
                    type="submit"
                    disabled={isRegistering}
                    className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 text-sm font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                  >
                    {isRegistering ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Creating Institute...</span>
                      </>
                    ) : (
                      "Create Institute Account"
                    )}
                  </button>
                </form>

                <p className="mt-4 text-center text-xs text-slate-400">
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-violet-300 hover:underline"
                  >
                    Sign In
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* =================================================================
2. DESKTOP UI (>= 768px): Exact Diagonal Curtain Card Match
         ================================================================= */}
      <div className="studyos-auth-shell hidden md:block">
        <main className="studyos-auth-card active" id="instituteAuthCard">
          <div className="studyos-curved-shape" aria-hidden="true" />
          <div className="studyos-curved-shape2" aria-hidden="true" />

          {/* LEFT CURTAIN BRANDING PANEL */}
          <aside className="studyos-info-content register">
            <h2 className="studyos-accent-heading">
              Institute
              <br />
              <em>Portal!</em>
            </h2>
            <p className="studyos-info-copy">
              Connect students via Sync Key, manage batches, and track live
              homework &amp; test readiness.
            </p>
          </aside>

          {/* RIGHT REGISTER / OTP PANEL */}
          <section
            className="studyos-form-box register"
            aria-label="Create institute account"
          >
            {pendingEmail ? (
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-400/35 bg-violet-500/15 text-violet-300">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold tracking-tight text-primary">
                      Verify Email OTP
                    </h1>
                    <p className="truncate text-[11.5px] text-secondary">
                      Sent to{" "}
                      <span className="font-mono text-primary">
                        {pendingEmail}
                      </span>
                    </p>
                  </div>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11.5px] text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    <span>{regError}</span>
                  </div>
                )}

                {otpInfo && (
                  <div
                    role="status"
                    className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11.5px] text-emerald-300"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{otpInfo}</span>
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="mt-4">
                  <label
                    htmlFor="inst-curtain-otp"
                    className="block text-xs font-medium text-secondary"
                  >
                    6-Digit Verification Code
                  </label>
                  <input
                    id="inst-curtain-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    required
                    disabled={isVerifyingOtp}
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="123456"
                    className="mt-2 h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-center font-mono text-xl font-bold tracking-[0.35em] text-primary placeholder:text-muted focus:border-violet-400 focus:outline-none"
                  />

                  <button
                    type="submit"
                    className="studyos-btn-submit"
                    disabled={isVerifyingOtp}
                  >
                    {isVerifyingOtp ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      "Verify & Launch Institute"
                    )}
                  </button>
                </form>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isResendingOtp}
                    className="inline-flex items-center gap-1.5 font-semibold text-violet-400 hover:text-violet-300 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isResendingOtp ? "animate-spin" : ""}`}
                    />
                    <span>{isResendingOtp ? "Sending..." : "Resend OTP"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPendingEmail(null);
                      setOtpCode("");
                      setRegError(null);
                      setOtpInfo(null);
                    }}
                    className="text-secondary hover:text-primary cursor-pointer"
                  >
                    Change email
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h1 className="studyos-form-title">Institute Register</h1>
                <p className="text-xs text-secondary">
                  Create your Teacher &amp; Coaching workspace
                </p>

                {regError && (
                  <div
                    role="alert"
                    className="mt-2 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                    <span>{regError}</span>
                  </div>
                )}

                <form onSubmit={handleRegisterSubmit} noValidate>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="studyos-input-box !mt-2 !h-[44px]">
                      <input
                        type="text"
                        id="instName"
                        name="instituteName"
                        placeholder=" "
                        required
                        disabled={isRegistering}
                        value={instituteName}
                        onChange={(e) => setInstituteName(e.target.value)}
                      />
                      <label htmlFor="instName">Institute Name</label>
                    </div>

                    <div className="studyos-input-box !mt-2 !h-[44px]">
                      <input
                        type="text"
                        id="instTeacherName"
                        name="fullName"
                        placeholder=" "
                        required
                        autoComplete="name"
                        disabled={isRegistering}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                      <label htmlFor="instTeacherName">Teacher Name</label>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-3">
                    <div className="studyos-input-box col-span-3 !mt-2 !h-[44px]">
                      <input
                        type="text"
                        id="instSubjects"
                        name="subjects"
                        placeholder=" "
                        disabled={isRegistering}
                        value={subjects}
                        onChange={(e) => setSubjects(e.target.value)}
                      />
                      <label htmlFor="instSubjects">Subjects (Opt.)</label>
                    </div>

                    <div className="studyos-input-box col-span-2 !mt-2 !h-[44px]">
                      <input
                        type="text"
                        id="instCity"
                        name="city"
                        placeholder=" "
                        disabled={isRegistering}
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                      <label htmlFor="instCity">City (Opt.)</label>
                    </div>
                  </div>

                  <div className="studyos-input-box !mt-2 !h-[44px]">
                    <input
                      type="email"
                      id="instEmail"
                      name="email"
                      placeholder=" "
                      required
                      autoComplete="email"
                      disabled={isRegistering}
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                    />
                    <label htmlFor="instEmail">Official Email Address</label>
                  </div>

                  <div className="studyos-input-box !mt-2 !h-[44px]">
                    <input
                      type="password"
                      id="instPassword"
                      name="password"
                      placeholder=" "
                      required
                      autoComplete="new-password"
                      disabled={isRegistering}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                    />
                    <label htmlFor="instPassword">
                      Password (Min. 8 chars)
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="studyos-btn-submit !mt-3.5"
                    disabled={isRegistering}
                  >
                    {isRegistering ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Creating Institute...</span>
                      </>
                    ) : (
                      "Create Institute Account"
                    )}
                  </button>

                  <p className="studyos-switch-row !mt-3">
                    Already have an account?
                    <Link href="/login" className="studyos-switch-btn">
                      Sign In
                    </Link>
                  </p>
                </form>
              </>
            )}
          </section>
        </main>
      </div>
    </>
  );
}