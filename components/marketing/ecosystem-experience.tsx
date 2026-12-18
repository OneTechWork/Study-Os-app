"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Monitor,
  Send,
  ShieldCheck,
  Smartphone,
  Tablet,
} from "lucide-react";
import { BlurReveal, STUDYOS_EASE } from "./motion-primitives";
import { StudyOsIcon } from "./studyos-icon";

type DeviceTab = "android" | "ios" | "desktop";

const PWA_GUIDES: Record<
  DeviceTab,
  { title: string; subtitle: string; steps: string[] }
> = {
  android: {
    title: "Android (Chrome)",
    subtitle: "Full-screen app icon + lock-screen push alerts",
    steps: [
      "Open StudyOS in Chrome and sign in to your Student or Institute portal.",
      "Tap the browser menu icon in the top-right corner.",
      "Select the option to install or add StudyOS to your Home screen, then confirm.",
    ],
  },
  ios: {
    title: "iPhone & iPad (Safari)",
    subtitle: "Standalone home-screen launch without App Store bloat",
    steps: [
      "Open StudyOS in Safari on your iPhone or iPad.",
      "Tap the Share button in the bottom or top toolbar.",
      "Scroll down, tap Add to Home Screen, and confirm to save the app icon.",
    ],
  },
  desktop: {
    title: "Windows & Mac",
    subtitle: "Quiet window mode ideal for Strict Lockdown sessions",
    steps: [
      "Visit StudyOS in Chrome, Edge, or another Chromium-based browser.",
      "Click the install icon inside the right side of the address bar (or open the browser menu).",
      "Confirm Install to launch StudyOS in its own distraction-free window.",
    ],
  },
};

export function EcosystemExperience() {
  /* ---------------- Two-Way Sync Bridge ---------------- */
  const [hwAssigned, setHwAssigned] = React.useState(false);
  const [hwCompleted, setHwCompleted] = React.useState(false);
  const [pulseDir, setPulseDir] = React.useState<"forward" | "reverse" | null>(
    null,
  );

  const handleAssignHw = () => {
    setHwAssigned(true);
    setHwCompleted(false);
    setPulseDir("forward");
    window.setTimeout(() => setPulseDir(null), 1100);
  };

  const handleCompleteHw = () => {
    if (!hwAssigned) return;
    setHwCompleted(true);
    setPulseDir("reverse");
    window.setTimeout(() => setPulseDir(null), 1100);
  };

  const handleResetBridge = () => {
    setHwAssigned(false);
    setHwCompleted(false);
    setPulseDir(null);
  };

  /* ---------------- Privacy X-Ray Switch ---------------- */
  const [roleView, setRoleView] = React.useState<"student" | "teacher">(
    "student",
  );

  /* ---------------- PWA Device Tab ---------------- */
  const [device, setDevice] = React.useState<DeviceTab>("android");

  return (
    <div className="relative bg-[#050508] text-zinc-100">
      {/* =====================================================================
          1. HERO HEADER (Clears fixed glass navbar)
         ===================================================================== */}
      <section className="relative overflow-hidden px-4 pb-20 pt-32 sm:px-6 sm:pb-24 sm:pt-36 lg:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-0 h-[440px] w-[780px] -translate-x-1/2 rounded-full bg-violet-700/[0.15] blur-[130px]" />
          <div className="bg-halftone-violet absolute inset-0 opacity-70" />
        </div>

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: STUDYOS_EASE }}
            className="font-mono text-[11px] uppercase tracking-[0.26em] text-zinc-400"
          >
            Sync Architecture · Privacy · PWA
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.7, delay: 0.08, ease: STUDYOS_EASE }}
            className="font-editorial mt-4 text-[clamp(2.6rem,6.5vw,4.9rem)] leading-[1.03] tracking-[-0.02em] text-white"
          >
            Connected where it helps. Sealed where it{" "}
            <em className="italic text-violet-200">matters.</em>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16, ease: STUDYOS_EASE }}
            className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base"
          >
            One 6-character Sync Key links coaching batches with student
            workspaces—while database-level Row Level Security keeps private
            notes out of reach.
          </motion.p>
        </div>
      </section>

      {/* =====================================================================
          2. INTERACTIVE TWO-WAY SYNC BRIDGE
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="overflow-hidden border border-white/[0.1] bg-[#08080D]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#050508] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 sm:px-7">
              <span>01 · Two-Way Sync Bridge</span>
              <span className="text-violet-300">KEY: INST-94K2XP</span>
            </div>

            <div className="p-6 sm:p-9">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h2 className="font-editorial text-3xl text-white sm:text-4xl">
                    Watch the reverse-sync{" "}
                    <em className="italic text-violet-200">loop.</em>
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    Step 1: assign homework on the institute side. Step 2: mark
                    it complete on the student device and watch the cohort
                    counter update automatically.
                  </p>
                </div>
                {(hwAssigned || hwCompleted) && (
                  <button
                    type="button"
                    onClick={handleResetBridge}
                    className="w-fit rounded-full border border-white/15 px-4 py-1.5 font-mono text-[11px] text-zinc-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
                  >
                    Reset Loop
                  </button>
                )}
              </div>

              <div className="mt-8 grid items-center gap-6 lg:grid-cols-11">
                {/* Institute Node */}
                <div className="rounded-[24px] border border-violet-400/30 bg-[#050508] p-6 lg:col-span-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                      <Building2 className="h-4 w-4 text-violet-300" />
                      Institute Portal
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      COHORT
                    </span>
                  </div>

                  <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0B0B11] p-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      DPP-04 Completion
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold text-white">
                      {hwCompleted ? "42 / 42" : hwAssigned ? "41 / 42" : "—"}
                    </p>
                    <p className="mt-1 text-xs text-zinc-400">
                      {hwCompleted
                        ? "Reverse trigger received live."
                        : hwAssigned
                          ? "Waiting on 1 student submission."
                          : "No task pushed yet."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleAssignHw}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white py-2.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-200 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>
                      {hwAssigned ? "Re-send Homework" : "1. Assign Homework"}
                    </span>
                  </button>
                </div>

                {/* Sync Wire */}
                <div className="flex flex-col items-center justify-center lg:col-span-3">
                  <div className="rounded-xl border border-violet-400/35 bg-violet-500/10 px-4 py-2 font-mono text-xs font-semibold tracking-widest text-violet-200">
                    INST-94K2XP
                  </div>

                  <div className="relative mt-4 h-[2px] w-full max-w-[200px] overflow-hidden rounded-full bg-white/[0.12]">
                    {pulseDir === "forward" && (
                      <motion.div
                        initial={{ x: "-100%" }}
                        animate={{ x: "200%" }}
                        transition={{ duration: 0.9, ease: "easeInOut" }}
                        className="h-full w-1/2 bg-gradient-to-r from-transparent via-violet-300 to-cyan-300"
                      />
                    )}
                    {pulseDir === "reverse" && (
                      <motion.div
                        initial={{ x: "200%" }}
                        animate={{ x: "-100%" }}
                        transition={{ duration: 0.9, ease: "easeInOut" }}
                        className="h-full w-1/2 bg-gradient-to-r from-cyan-300 via-white to-transparent"
                      />
                    )}
                  </div>

                  <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                    {pulseDir === "forward"
                      ? "INSTITUTE → STUDENT"
                      : pulseDir === "reverse"
                        ? "STUDENT → INSTITUTE"
                        : "REAL-TIME SYNC CHANNEL"}
                  </p>
                </div>

                {/* Student Node */}
                <div className="rounded-[24px] border border-cyan-400/30 bg-[#050508] p-6 lg:col-span-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                      <GraduationCap className="h-4 w-4 text-cyan-300" />
                      Student Phone
                    </span>
                    <span className="font-mono text-[10px] text-cyan-300">
                      {hwCompleted
                        ? "DONE"
                        : hwAssigned
                          ? "RECEIVED"
                          : "IDLE"}
                    </span>
                  </div>

                  <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#0B0B11] p-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Batch Queue
                    </p>
                    <p className="mt-1 text-sm font-medium text-white">
                      {hwAssigned
                        ? "Rotational Motion DPP-04"
                        : "No synced homework yet"}
                    </p>
                    <p className="mt-1 text-xs text-zinc-400">
                      {hwCompleted
                        ? "Marked complete — synced back automatically."
                        : hwAssigned
                          ? "Tap below to complete and notify cohort metrics."
                          : "Assign homework on the left to test delivery."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCompleteHw}
                    disabled={!hwAssigned || hwCompleted}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-cyan-400/40 bg-cyan-400/15 py-2.5 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-400/25 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {hwCompleted
                        ? "Completed & Synced Back"
                        : "2. Mark Complete"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          3. PRIVACY X-RAY SWITCH (Student vs Teacher View — RLS Wall)
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="overflow-hidden border border-white/[0.1] bg-[#08080D]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#050508] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 sm:px-7">
              <span>02 · Privacy X-Ray (Row Level Security)</span>
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <Lock className="h-3 w-3" />
                DB-LEVEL ISOLATION
              </span>
            </div>

            <div className="p-6 sm:p-9">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div className="max-w-lg">
                  <h2 className="font-editorial text-3xl text-white sm:text-4xl">
                    Toggle who is{" "}
                    <em className="italic text-violet-200">looking.</em>
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    Switch to Teacher view and see exactly what stays blurred
                    behind Supabase Row Level Security policies.
                  </p>
                </div>

                <div className="inline-flex w-fit rounded-full border border-white/[0.1] bg-[#050508] p-1">
                  {(
                    [
                      { id: "student", label: "View as Student", icon: Eye },
                      { id: "teacher", label: "View as Teacher", icon: EyeOff },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = roleView === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setRoleView(opt.id)}
                        className={`relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "text-[#09090B]"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="privacy-role-pill"
                            transition={{
                              type: "spring",
                              stiffness: 380,
                              damping: 30,
                            }}
                            className="absolute inset-0 rounded-full bg-white"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5" />
                        <span className="relative z-10">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 grid gap-5 md:grid-cols-2">
                {/* Shared Coaching Column */}
                <div className="rounded-[24px] border border-cyan-400/25 bg-[#050508] p-6">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em]">
                    <span className="text-cyan-300">Shared Batch Layer</span>
                    <span className="text-zinc-400">Visible to Both</span>
                  </div>
                  <div className="mt-5 space-y-3">
                    {[
                      {
                        label: "Assigned Batch DPP-04",
                        meta: "Completed · Synced",
                      },
                      {
                        label: "JEE Morning Batch Timetable",
                        meta: "Mon / Wed / Fri · 05:00 PM",
                      },
                      {
                        label: "Exam Readiness Percentage",
                        meta: "82% Syllabus Covered",
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#0B0B11] px-4 py-3 text-sm"
                      >
                        <span className="inline-flex items-center gap-2 text-white">
                          <Check className="h-3.5 w-3.5 text-cyan-300" />
                          {row.label}
                        </span>
                        <span className="hidden font-mono text-[10px] text-zinc-400 sm:inline">
                          {row.meta}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Private Student Column */}
                <div className="relative overflow-hidden rounded-[24px] border border-white/[0.1] bg-[#050508] p-6">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em]">
                    <span className="text-violet-300">
                      Private Student Vault
                    </span>
                    <span className="text-zinc-400">
                      {roleView === "teacher" ? "Blocked by RLS" : "Owner Only"}
                    </span>
                  </div>

                  <div
                    className={`mt-5 space-y-3 transition-all duration-300 ${
                      roleView === "teacher"
                        ? "select-none blur-md opacity-40"
                        : ""
                    }`}
                  >
                    {[
                      {
                        label: "Personal Mistake-Log Notes",
                        meta: "“Keep missing sign flip in Lenz law”",
                      },
                      {
                        label: "Study Vault Flashcards",
                        meta: "48 Private Active-Recall Cards",
                      },
                      {
                        label: "Non-Coaching Daily Goals",
                        meta: "Self-study targets & habits",
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="rounded-xl border border-white/[0.07] bg-[#0B0B11] px-4 py-3"
                      >
                        <p className="text-sm font-medium text-white">
                          {row.label}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {row.meta}
                        </p>
                      </div>
                    ))}
                  </div>

                  <AnimatePresence>
                    {roleView === "teacher" && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="absolute inset-0 flex flex-col items-center justify-center bg-[#050508]/60 p-6 text-center backdrop-blur-[2px]"
                      >
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-400/40 bg-violet-500/15">
                          <Lock className="h-5 w-5 text-violet-200" />
                        </div>
                        <p className="mt-3 text-sm font-semibold text-white">
                          Restricted by Row Level Security
                        </p>
                        <p className="mt-1 max-w-xs text-xs text-zinc-400">
                          Institute queries only receive shared batch records.
                          Private notes and Vault cards never leave the
                          student&apos;s own session.
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          4. CROSS-DEVICE PWA INSTALL GUIDE
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="rounded-[32px] border border-white/[0.09] bg-[#08080D] p-6 sm:p-10">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="flex items-center gap-4">
                <StudyOsIcon className="h-14 w-14" />
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-500">
                    Installable Web App
                  </p>
                  <h2 className="font-editorial mt-1 text-3xl text-white sm:text-4xl">
                    One workspace on every{" "}
                    <em className="italic text-violet-200">screen.</em>
                  </h2>
                </div>
              </div>

              <div className="inline-flex w-fit rounded-full border border-white/[0.1] bg-[#050508] p-1">
                {(
                  [
                    { id: "android", label: "Android", icon: Smartphone },
                    { id: "ios", label: "iOS", icon: Tablet },
                    { id: "desktop", label: "Desktop", icon: Monitor },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = device === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDevice(item.id)}
                      className={`relative inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "text-[#09090B]"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="pwa-device-pill"
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 30,
                          }}
                          className="absolute inset-0 rounded-full bg-white"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={device}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: STUDYOS_EASE }}
                className="mt-8 grid gap-6 lg:grid-cols-12 lg:items-center"
              >
                <div className="lg:col-span-4">
                  <p className="text-xl font-semibold text-white">
                    {PWA_GUIDES[device].title}
                  </p>
                  <p className="mt-1.5 text-sm text-zinc-400">
                    {PWA_GUIDES[device].subtitle}
                  </p>
                  <div className="mt-5 inline-flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#050508] px-4 py-3">
                    <img
                      src="/icons/icon-192.png"
                      alt="StudyOS app icon"
                      className="h-9 w-9 rounded-xl ring-1 ring-white/15"
                    />
                    <div>
                      <p className="text-xs font-semibold text-white">
                        StudyOS
                      </p>
                      <p className="font-mono text-[10px] text-zinc-500">
                        Progressive Web App
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 lg:col-span-8">
                  {PWA_GUIDES[device].steps.map((text, idx) => (
                    <div
                      key={text}
                      className="rounded-2xl border border-white/[0.08] bg-[#050508] p-5"
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-violet-300">
                        0{idx + 1}
                      </span>
                      <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                        {text}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          5. FINAL CTA
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="flex flex-col justify-between gap-6 border-t border-white/[0.1] pt-12 md:flex-row md:items-center">
            <div className="max-w-lg">
              <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Built by One Tech Work</span>
              </p>
              <h3 className="font-editorial mt-2 text-3xl text-white sm:text-4xl">
                Want the story behind the{" "}
                <em className="italic text-violet-200">system?</em>
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/about"
                className="rounded-full border border-white/[0.14] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/30"
              >
                About &amp; Contact
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200"
              >
                <span>Get Started Free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </BlurReveal>
      </section>
    </div>
  );
}