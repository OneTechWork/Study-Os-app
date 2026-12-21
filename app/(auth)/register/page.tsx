import * as React from "react";
import Link from "next/link";
import { Instrument_Serif } from "next/font/google";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  GraduationCap,
} from "lucide-react";
import { SlidingAuthCard } from "@/components/auth/sliding-auth-card";
import { StudyOsIcon } from "@/components/marketing/studyos-icon";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

function AuthGlassSkeleton() {
  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#050508] p-4">
      <div
        aria-busy="true"
        aria-label="Loading StudyOS"
        className="mx-auto w-full max-w-[390px] rounded-[28px] border border-white/[0.1] bg-[#08080D]/90 p-[1px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.9),0_0_48px_-16px_rgba(139,92,246,0.3)] backdrop-blur-2xl md:max-w-[780px] md:rounded-[26px]"
      >
        <div className="flex h-[430px] w-full items-center justify-center md:h-[520px]">
          <div className="relative flex h-11 w-11 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/20" />
            <span className="h-9 w-9 animate-spin rounded-full border-2 border-white/15 border-t-violet-300" />
          </div>
        </div>
      </div>
    </div>
  );
}

async function RegisterContent({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; redirectTo?: string }>;
}) {
  const params = await searchParams;
  const rawRedirect = params?.redirectTo;
  const safeRedirect =
    typeof rawRedirect === "string" &&
    rawRedirect.startsWith("/") &&
    !rawRedirect.startsWith("//")
      ? rawRedirect
      : null;

  if (params?.role === "student" || safeRedirect?.startsWith("/join/")) {
    return <SlidingAuthCard initialMode="register" />;
  }

  const studentHref = safeRedirect
    ? `/register?role=student&redirectTo=${encodeURIComponent(safeRedirect)}`
    : "/register?role=student";
  const signInHref = safeRedirect
    ? `/login?redirectTo=${encodeURIComponent(safeRedirect)}`
    : "/login";

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#050508] px-4 py-6 text-zinc-100 antialiased selection:bg-violet-500/30 selection:text-white sm:px-6 sm:py-8">
      {/* Subtle Royal-Violet Glow + Halftone Dot Texture */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-[460px] w-[820px] -translate-x-1/2 rounded-full bg-violet-700/[0.16] blur-[130px]" />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(rgba(167, 139, 250, 0.2) 1px, transparent 1px)",
            backgroundSize: "20px 20px",
            WebkitMaskImage:
              "radial-gradient(ellipse 64% 58% at 50% 24%, #000 18%, transparent 78%)",
            maskImage:
              "radial-gradient(ellipse 64% 58% at 50% 24%, #000 18%, transparent 78%)",
          }}
        />
      </div>

      {/* Centered Top Navigation Row */}
      <div className="relative z-10 mb-6 grid w-full max-w-4xl grid-cols-[1fr_auto_1fr] items-center sm:mb-7">
        <Link
          href="/"
          className="group inline-flex justify-self-start items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 backdrop-blur-md transition-colors hover:border-white/20 hover:text-white sm:px-3.5"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          <span>Home</span>
        </Link>

        <Link href="/" className="inline-flex items-center gap-2">
          <StudyOsIcon priority className="h-7 w-7 sm:h-8 sm:w-8" />
          <span className="text-sm font-semibold tracking-tight text-white">
            StudyOS
          </span>
        </Link>

        <Link
          href={signInHref}
          className="justify-self-end rounded-full px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
        >
          Sign in
        </Link>
      </div>

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-4xl">
        <div className="mx-auto mb-7 max-w-2xl text-center sm:mb-9">
          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-violet-200/90">
            StudyOS Ecosystem · Early Access
          </p>
          <h1
            className={`${instrumentSerif.className} mt-2.5 text-[clamp(2.35rem,5.4vw,3.9rem)] font-normal leading-[1.03] tracking-[-0.02em] text-white`}
          >
            Choose your StudyOS{" "}
            <em className="italic text-violet-200">workspace.</em>
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-zinc-400">
            Start a private self-study workspace or launch a connected coaching
            command center—both at ₹0 during Early Access.
          </p>
        </div>

        {/* Two Portal Cards */}
        <div className="grid gap-4 md:grid-cols-2 md:gap-5">
          {/* Student Card */}
          <Link
            href={studentHref}
            className="group relative flex flex-col justify-between overflow-hidden rounded-[26px] border border-white/[0.1] bg-[#0B0B11]/90 p-6 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/40 hover:bg-[#0E0E17] sm:p-7"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/35 to-transparent opacity-60 transition-opacity group-hover:opacity-100"
            />

            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                  01 · Personal OS
                </span>
              </div>

              <h2 className="mt-5 text-xl font-semibold tracking-tight text-white">
                Student Account
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Track daily self-study hours, Strict Lockdown focus sessions,
                auto-resetting routines, exam readiness, and connect with your
                coaching via Sync Key.
              </p>

              <ul className="mt-4 space-y-2 border-t border-white/[0.07] pt-4 text-xs leading-relaxed text-zinc-300">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                  <span>Private Study Vault &amp; notes (RLS isolated)</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
                  <span>12:00 AM auto-resetting habits &amp; streaks</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white py-2.5 text-sm font-semibold text-[#09090B] transition-colors group-hover:bg-zinc-200 sm:py-3">
              <span>Register as Student</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>

          {/* Institute / Teacher Card */}
          <Link
            href="/register/institute"
            className="group relative flex flex-col justify-between overflow-hidden rounded-[26px] border border-white/[0.1] bg-[#0B0B11]/90 p-6 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-violet-400/45 hover:bg-[#0E0E17] sm:p-7"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/40 to-transparent opacity-60 transition-opacity group-hover:opacity-100"
            />

            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
                  <Building2 className="h-5 w-5" />
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                  02 · Command Center
                </span>
              </div>

              <h2 className="mt-5 text-xl font-semibold tracking-tight text-white">
                Teacher / Institute Account
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Connect students via one Sync Key, manage multi-day coaching
                batches, push homework &amp; tests with lock-screen alerts, and
                monitor live analytics.
              </p>

              <ul className="mt-4 space-y-2 border-t border-white/[0.07] pt-4 text-xs leading-relaxed text-zinc-300">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />
                  <span>Unique 6-character Sync Key onboarding</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300" />
                  <span>360° cohort momentum &amp; drop-off diagnostics</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/[0.16] bg-white/[0.05] py-2.5 text-sm font-semibold text-white transition-colors group-hover:border-violet-300/50 group-hover:bg-white/[0.1] sm:py-3">
              <span>Register Your Institute</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        </div>

        {/* Footer Links & Legal Consent */}
        <div className="mt-6 space-y-2 text-center sm:mt-7">
          <p className="text-sm text-zinc-400">
            Already have a Student or Institute account?{" "}
            <Link
              href={signInHref}
              className="whitespace-nowrap border-b border-violet-300/50 pb-0.5 font-medium text-violet-200 transition-colors hover:border-white hover:text-white"
            >
              Sign in here
            </Link>
          </p>
          <p className="font-mono text-[10px] leading-relaxed text-zinc-500">
            By continuing, you agree to StudyOS&apos;s{" "}
            <Link
              href="/terms"
              className="whitespace-nowrap underline decoration-zinc-700 underline-offset-4 transition-colors hover:text-zinc-300"
            >
              Terms &amp; Conditions
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="whitespace-nowrap underline decoration-zinc-700 underline-offset-4 transition-colors hover:text-zinc-300"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

interface RegisterChooserPageProps {
  searchParams: Promise<{ role?: string; redirectTo?: string }>;
}

export default function RegisterChooserPage({
  searchParams,
}: RegisterChooserPageProps) {
  return (
    <React.Suspense fallback={<AuthGlassSkeleton />}>
      <RegisterContent searchParams={searchParams} />
    </React.Suspense>
  );
}