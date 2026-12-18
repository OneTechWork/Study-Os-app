"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { BlurReveal, STUDYOS_EASE } from "./motion-primitives";
import { DeskShowcase } from "./desk-showcase";
import { StudyOsIcon } from "./studyos-icon";

const FAQ_ITEMS = [
  {
    q: "Is StudyOS free right now?",
    a: "Yes. Both Student Workspace and Institute Command Center are available at ₹0 during Early Access with no card required.",
  },
  {
    q: "Can my coaching teacher see my personal notes or Study Vault?",
    a: "No. Personal Study Vault flashcards, private notes, and self-study tasks stay isolated behind Supabase Row Level Security. Connected teachers only see assigned batch homework, readiness metrics, and shared progress.",
  },
  {
    q: "How does the 12:00 AM auto-reset work?",
    a: "Recurring daily habits uncheck cleanly at local midnight so every day starts fresh, while one-time homework and active focus timers split cleanly across midnight without losing logged hours.",
  },
  {
    q: "Do I need to install anything from an app store?",
    a: "No. StudyOS runs in the browser and installs as a lightweight Progressive Web App (PWA) on Android, iOS, Windows, and Mac with lock-screen web push reminders.",
  },
  {
    q: "How do students join a coaching institute?",
    a: "Every registered institute gets a unique 6-character Sync Key (like INST-94K2XP). Students enter it once inside their workspace to auto-sync batches, schedules, and homework.",
  },
];

// Deterministic 100-square focus consistency pattern
const SQUARE_STATES = Array.from({ length: 100 }, (_, i) => {
  const active =
    (i * 17 + 13) % 100 < 92 &&
    !(
      i === 19 ||
      i === 42 ||
      i === 61 ||
      i === 74 ||
      i === 88 ||
      i === 93 ||
      i === 96 ||
      i === 99
    );
  const bright = active && (i % 7 === 0 || i % 11 === 0);
  return { id: i, active, bright };
});

export function HomeExperience() {
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);
  const [copiedKey, setCopiedKey] = React.useState(false);

  const handleCopyKey = async () => {
    try {
      await navigator.clipboard.writeText("INST-94K2XP");
    } catch {
      // ignore clipboard errors
    }
    setCopiedKey(true);
    window.setTimeout(() => setCopiedKey(false), 1800);
  };

  return (
    <div className="relative bg-[#050508] text-zinc-100">
      {/* =====================================================================
          1. HERO STAGE — 3D Monolith + Royal Violet Halftone + Editorial Serif
         ===================================================================== */}
      <section className="relative overflow-hidden px-4 pb-20 pt-32 sm:px-6 sm:pb-28 sm:pt-36 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <div className="absolute left-1/2 top-0 h-[520px] w-[860px] -translate-x-1/2 rounded-full bg-violet-700/[0.17] blur-[130px]" />
          <div className="bg-halftone-violet absolute inset-0" />
        </div>

        <div className="relative z-10 mx-auto max-w-5xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: STUDYOS_EASE }}
            className="font-mono text-[11px] uppercase tracking-[0.26em] text-zinc-400"
          >
            Academic Operating System · India
          </motion.p>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: STUDYOS_EASE }}
            className="relative mx-auto mt-3 w-full max-w-[360px] sm:max-w-[440px]"
          >
            <motion.img
              src="/marketing/hero-monolith.webp"
              alt="StudyOS sculptural obsidian and titanium open-book emblem"
              loading="eager"
              decoding="async"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
              className="mask-monolith-edge mix-blend-screen mx-auto block h-auto w-full select-none"
            />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.7, delay: 0.12, ease: STUDYOS_EASE }}
            className="font-editorial -mt-4 text-[clamp(2.8rem,7.2vw,5.4rem)] leading-[1.03] tracking-[-0.02em] text-white sm:-mt-8"
          >
            Every student has goals.
            <br />
            Few have a <em className="italic text-violet-200">System.</em>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.22, ease: STUDYOS_EASE }}
            className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base"
          >
            Strict Lockdown focus timers, midnight auto-resetting routines, and
            one-key coaching batch sync—built calm so you can actually finish
            the work.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: STUDYOS_EASE }}
            className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <Link
              href="/register?role=student"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-[#09090B] transition-all hover:bg-zinc-200 active:scale-[0.98] sm:w-auto"
            >
              <span>Start as Student — Free</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register/institute"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.04] px-7 py-3 text-sm font-medium text-white backdrop-blur-md transition-colors hover:border-white/30 hover:bg-white/[0.08] sm:w-auto"
            >
              <span>Register Institute</span>
            </Link>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.42 }}
            className="mt-5 font-mono text-[11px] text-zinc-500"
          >
            Free Early Access · Installable PWA · No card required
          </motion.p>
        </div>
      </section>

      {/* =====================================================================
          2. 4-CELL HAIRLINE STATS STRIP
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="grid grid-cols-2 divide-x divide-y divide-white/[0.08] border-y border-white/[0.08] md:grid-cols-4 md:divide-y-0">
            {[
              { num: "2", suffix: " OS", label: "Student & Institute Portals" },
              { num: "12:00", suffix: " AM", label: "Automatic Midnight Reset" },
              { num: "360", suffix: "°", label: "Cohort Diagnostic X-Ray" },
              { num: "1", suffix: "-Key", label: "Instant Coaching Sync" },
            ].map((item) => (
              <div key={item.label} className="px-5 py-8 sm:px-8 sm:py-10">
                <p className="text-3xl font-light tracking-tight text-white sm:text-4xl">
                  {item.num}
                  <span className="text-violet-300">{item.suffix}</span>
                </p>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          3. LIVING DESK SHOWCASE
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:px-8">
        <BlurReveal className="mx-auto mb-12 max-w-2xl text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet-300/90">
            Live Workspace Preview
          </p>
          <h2 className="font-editorial mt-3 text-[clamp(2.2rem,4.8vw,3.6rem)] leading-[1.06] text-white">
            One desk. Every study{" "}
            <em className="italic text-violet-200">mode.</em>
          </h2>
        </BlurReveal>

        <BlurReveal delay={0.1}>
          <DeskShowcase />
        </BlurReveal>
      </section>

      {/* =====================================================================
          4. GIANT NUMERAL BENTO GRID
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:px-8">
        <BlurReveal className="mb-12 max-w-xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
            System Proof
          </p>
          <h2 className="font-editorial mt-2 text-[clamp(2rem,4.4vw,3.3rem)] leading-[1.06] text-white">
            Built to stay out of your{" "}
            <em className="italic text-violet-200">way.</em>
          </h2>
        </BlurReveal>

        <div className="grid gap-4 md:grid-cols-12">
          {/* Card 1: 100-square Consistency Grid */}
          <BlurReveal className="md:col-span-7">
            <div className="flex h-full flex-col justify-between rounded-[26px] border border-white/[0.08] bg-[#0B0B11] p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-5xl font-semibold tracking-tight text-violet-200 sm:text-6xl">
                    92<span className="text-3xl text-cyan-300">%</span>
                  </p>
                  <p className="mt-2 text-sm text-zinc-400">
                    Sample syllabus consistency visualized across 100 sessions.
                  </p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                  10×10 Grid
                </span>
              </div>

              <div className="mt-8 grid grid-cols-10 gap-1.5 sm:grid-cols-[repeat(20,minmax(0,1fr))]">
                {SQUARE_STATES.map((sq) => (
                  <span
                    key={sq.id}
                    className={`aspect-square rounded-[4px] transition-transform duration-200 hover:scale-125 ${
                      sq.bright
                        ? "bg-cyan-300"
                        : sq.active
                          ? "bg-violet-400/75"
                          : "bg-white/[0.07]"
                    }`}
                  />
                ))}
              </div>
            </div>
          </BlurReveal>

          {/* Card 2 & 3 Stacked */}
          <div className="grid gap-4 md:col-span-5">
            <BlurReveal delay={0.08}>
              <div className="rounded-[26px] border border-white/[0.08] bg-[#0B0B11] p-6 sm:p-7">
                <p className="text-5xl font-semibold tracking-tight text-white">
                  0
                </p>
                <p className="mt-2 text-sm text-zinc-400">
                  Manual resets required. Recurring routines refresh cleanly at{" "}
                  <span className="font-mono text-zinc-200">12:00 AM</span>.
                </p>
              </div>
            </BlurReveal>

            <BlurReveal delay={0.14}>
              <div className="rounded-[26px] border border-white/[0.08] bg-[#0B0B11] p-6 sm:p-7">
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#050508] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Bell className="h-4 w-4 text-violet-300" />
                    <div>
                      <p className="text-xs font-medium text-white">
                        Rotational Motion DPP-04
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Tab-safe push · Focus timer stays unbroken
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-cyan-300">
                    NOW
                  </span>
                </div>
                <p className="mt-4 text-sm text-zinc-400">
                  Lock-screen alerts do not interrupt an active Strict Lockdown
                  session.
                </p>
              </div>
            </BlurReveal>
          </div>

          {/* Card 4: Tactile 3D CSS Keycaps */}
          <BlurReveal delay={0.12} className="md:col-span-7">
            <div className="flex h-full flex-col justify-between rounded-[26px] border border-white/[0.08] bg-[#0B0B11] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
                    One-Key Onboarding
                  </p>
                  <p className="mt-1.5 text-lg font-medium text-white">
                    Join an entire coaching batch in six characters.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-1.5 font-mono text-[11px] text-zinc-200 transition-colors hover:bg-white/10 cursor-pointer"
                >
                  {copiedKey ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-cyan-300" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <span>Copy Key</span>
                  )}
                </button>
              </div>

              <div className="mt-7 flex flex-wrap gap-2">
                {["I", "N", "S", "T", "9", "4", "K", "2"].map((ch, idx) => (
                  <span
                    key={`${ch}-${idx}`}
                    className={`flex h-12 w-11 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-b from-zinc-800 to-zinc-950 font-mono text-base font-semibold shadow-[0_4px_0_#000,inset_0_1px_0_rgba(255,255,255,0.2)] sm:h-14 sm:w-12 ${
                      idx >= 4 ? "text-violet-200" : "text-white"
                    }`}
                  >
                    {ch}
                  </span>
                ))}
              </div>
            </div>
          </BlurReveal>

          {/* Card 5: Privacy Lock */}
          <BlurReveal delay={0.18} className="md:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-[26px] border border-white/[0.08] bg-[#0B0B11] p-6 sm:p-8">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                <Lock className="h-4 w-4 text-violet-300" />
              </div>
              <div className="mt-6">
                <p className="text-3xl font-semibold tracking-tight text-white">
                  Private by default.
                </p>
                <p className="mt-2 text-sm text-zinc-400">
                  Row Level Security keeps your personal Study Vault and private
                  notes isolated from coaching accounts.
                </p>
              </div>
            </div>
          </BlurReveal>
        </div>
      </section>

      {/* =====================================================================
          5. FRAMED TECHNICAL DIAGRAMS (01 – 03)
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:px-8">
        <BlurReveal className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
              How It Holds Together
            </p>
            <h2 className="font-editorial mt-2 text-[clamp(2rem,4.4vw,3.3rem)] leading-[1.06] text-white">
              Not parts of a system.{" "}
              <em className="italic text-violet-200">The system.</em>
            </h2>
          </div>
          <Link
            href="/features"
            className="inline-flex items-center gap-1.5 border-b border-white/30 pb-0.5 text-sm text-zinc-200 transition-colors hover:border-white hover:text-white"
          >
            <span>Explore interactive demos</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </BlurReveal>

        <div className="grid gap-5 md:grid-cols-3">
          {/* Diagram 01 */}
          <BlurReveal>
            <div className="h-full border border-white/[0.1] bg-[#08080D] p-5">
              <div className="relative h-36 overflow-hidden border border-white/[0.08] bg-[#050508] p-3">
                <div className="flex justify-between font-mono text-[9px] text-zinc-500">
                  <span>01 · GUARD</span>
                  <span className="text-cyan-300">ACTIVE</span>
                </div>
                <div className="mt-6 flex h-12 items-center gap-1.5">
                  {Array.from({ length: 18 }).map((_, i) => (
                    <span
                      key={i}
                      className="flex-1 bg-white/[0.12]"
                      style={{ height: `${35 + ((i * 23) % 60)}%` }}
                    />
                  ))}
                </div>
                <div className="animate-scanline pointer-events-none absolute inset-y-0 left-0 w-[1.5px] bg-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.9)]" />
              </div>
              <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                01 · Strict Lockdown
              </p>
              <p className="mt-1.5 text-sm text-zinc-300">
                Tab visibility detection shields deep work runs and splits
                overnight sessions cleanly at midnight.
              </p>
            </div>
          </BlurReveal>

          {/* Diagram 02 */}
          <BlurReveal delay={0.08}>
            <div className="h-full border border-white/[0.1] bg-[#08080D] p-5">
              <div className="relative flex h-36 flex-col justify-between border border-white/[0.08] bg-[#050508] p-3">
                <div className="flex justify-between font-mono text-[9px] text-zinc-500">
                  <span>02 · BRIDGE</span>
                  <span className="text-violet-300">INST-94K2XP</span>
                </div>
                <div className="my-auto flex items-center justify-between gap-2 px-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-violet-400" />
                  <span className="relative h-px flex-1 bg-white/15">
                    <motion.span
                      animate={{ left: ["0%", "96%"] }}
                      transition={{
                        duration: 2.2,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="absolute -top-[3px] h-[7px] w-[7px] rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,0.9)]"
                    />
                  </span>
                  <span className="h-2.5 w-2.5 rounded-full bg-cyan-300" />
                </div>
                <div className="flex justify-between font-mono text-[9px] text-zinc-500">
                  <span>INSTITUTE</span>
                  <span>STUDENT</span>
                </div>
              </div>
              <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                02 · Reverse-Sync Trigger
              </p>
              <p className="mt-1.5 text-sm text-zinc-300">
                Homework assigned on the institute console appears on student
                devices and updates cohort metrics on completion.
              </p>
            </div>
          </BlurReveal>

          {/* Diagram 03 */}
          <BlurReveal delay={0.14}>
            <div className="h-full border border-white/[0.1] bg-[#08080D] p-5">
              <div className="relative flex h-36 flex-col justify-between border border-white/[0.08] bg-[#050508] p-3">
                <div className="flex justify-between font-mono text-[9px] text-zinc-500">
                  <span>03 · ISOLATION</span>
                  <span className="text-zinc-300">RLS</span>
                </div>
                <div className="my-auto grid grid-cols-2 divide-x divide-violet-400/50 text-center">
                  <div className="pr-2">
                    <p className="font-mono text-[9px] text-cyan-300">SHARED</p>
                    <p className="mt-1 text-[10px] text-zinc-400">
                      Batches · DPP
                    </p>
                  </div>
                  <div className="pl-2">
                    <p className="font-mono text-[9px] text-zinc-500">LOCKED</p>
                    <p className="mt-1 select-none text-[10px] text-zinc-600 blur-[1.5px]">
                      Vault · Notes
                    </p>
                  </div>
                </div>
                <div className="text-center font-mono text-[9px] text-zinc-500">
                  DB-LEVEL BOUNDARY
                </div>
              </div>
              <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                03 · Privacy Wall
              </p>
              <p className="mt-1.5 text-sm text-zinc-300">
                Personal notes, private flashcards, and non-coaching tasks stay
                sealed away from institute views.
              </p>
            </div>
          </BlurReveal>
        </div>
      </section>

      {/* =====================================================================
          6. ATMOSPHERIC NIGHT WINDOW BANNER
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="relative overflow-hidden rounded-[30px] border border-white/[0.08]">
            <img
              src="/marketing/student-night-window.webp"
              alt="Calm rainy night study corner overlooking a distant city"
              loading="lazy"
              decoding="async"
              className="block h-[360px] w-full object-cover object-right sm:h-[420px]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#050508]/95 via-[#050508]/75 to-transparent"
            />
            <div className="absolute inset-0 flex flex-col justify-center px-7 sm:px-14">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet-200/80">
                For Students
              </p>
              <h2 className="font-editorial mt-2 max-w-md text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.05] text-white">
                Quiet the noise. Build daily{" "}
                <em className="italic text-violet-200">momentum.</em>
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-zinc-300">
                Subject hour targets, Study Vault active recall, and calm
                late-night focus runs that leave distractions outside.
              </p>
              <div className="mt-6">
                <Link
                  href="/for-students"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200"
                >
                  <span>Explore Student OS</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          7. HIGH-CONTRAST WHITE ACCESS FLIP CARD
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="rounded-[32px] bg-white px-6 py-10 text-[#09090B] sm:px-12 sm:py-14">
            <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-8 md:flex-row md:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500">
                  Early Access
                </p>
                <h2 className="font-editorial mt-2 text-[clamp(2.2rem,4.8vw,3.5rem)] leading-[1.04] text-[#09090B]">
                  Everything StudyOS does.{" "}
                  <em className="italic text-violet-700">₹0 right now.</em>
                </h2>
              </div>
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-600">
                <ShieldCheck className="h-4 w-4 text-violet-700" />
                <span>No card required</span>
              </p>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <div className="flex flex-col justify-between rounded-2xl border border-zinc-200 p-6 sm:p-8">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500">
                    Student Workspace
                  </p>
                  <p className="mt-2 text-4xl font-semibold tracking-tight">
                    ₹0{" "}
                    <span className="text-sm font-normal text-zinc-500">
                      / early access
                    </span>
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm text-zinc-700">
                    {[
                      "Strict Lockdown focus timer & tab guard",
                      "12:00 AM auto-resetting daily routines",
                      "Private Study Vault & exam readiness index",
                      "1-key coaching batch sync & web push alerts",
                    ].map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/register?role=student"
                  className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#09090B] py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
                >
                  <span>Start as Student</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-zinc-900 bg-[#09090B] p-6 text-white sm:p-8">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-violet-300">
                    Institute Command Center
                  </p>
                  <p className="mt-2 text-4xl font-semibold tracking-tight">
                    ₹0{" "}
                    <span className="text-sm font-normal text-zinc-400">
                      / early access
                    </span>
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm text-zinc-300">
                    {[
                      "Unique 6-character Sync Key onboarding",
                      "Multi-day batch timetable broadcasting",
                      "Targeted homework & lock-screen push alerts",
                      "360° student momentum & risk diagnostics",
                    ].map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/register/institute"
                  className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200"
                >
                  <span>Register Your Institute</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          8. ZERO-BOX HAIRLINE FAQ
         ===================================================================== */}
      <section id="faq" className="mx-auto max-w-3xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal className="mb-10 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
            FAQ
          </p>
          <h2 className="font-editorial mt-2 text-4xl text-white sm:text-5xl">
            Questions, <em className="italic text-violet-200">answered.</em>
          </h2>
        </BlurReveal>

        <div className="divide-y divide-white/[0.1] border-y border-white/[0.1]">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer"
                >
                  <span className="text-[15px] font-medium text-white">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-white" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: STUDYOS_EASE }}
                      className="overflow-hidden"
                    >
                      <p className="pb-5 pr-8 text-sm leading-relaxed text-zinc-400">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          9. NOTCHNOOK-STYLE ORBITAL 3D ICON PRE-FOOTER
         ===================================================================== */}
      <section className="mx-auto max-w-4xl px-4 pb-24 pt-4 text-center sm:px-6">
        <BlurReveal>
          <div className="relative mx-auto flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-white/[0.06]"
            />
            <span
              aria-hidden="true"
              className="absolute inset-6 rounded-full border border-violet-400/[0.14]"
            />
            <div
              aria-hidden="true"
              className="absolute h-28 w-28 rounded-full bg-violet-600/25 blur-2xl"
            />
            <StudyOsIcon className="relative z-10 h-20 w-20 sm:h-24 sm:w-24" />
          </div>

          <h2 className="font-editorial mt-2 text-[clamp(2rem,4.6vw,3.3rem)] leading-[1.06] text-white">
            Start your system{" "}
            <em className="italic text-violet-200">tonight.</em>
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-zinc-400">
            Free Early Access for students and coaching institutes across
            desktop, Android, and iOS.
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register?role=student"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200 sm:w-auto"
            >
              <span>Create Student Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register/institute"
              className="inline-flex w-full items-center justify-center rounded-full border border-white/[0.14] px-7 py-3 text-sm font-medium text-white transition-colors hover:border-white/30 sm:w-auto"
            >
              Register Institute
            </Link>
          </div>
        </BlurReveal>
      </section>
    </div>
  );
}