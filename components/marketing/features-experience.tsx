"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  EyeOff,
  Layers,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Unlock,
} from "lucide-react";
import { BlurReveal, STUDYOS_EASE } from "./motion-primitives";

/* ============================================================================
   DATA
   ============================================================================ */

type SubjectKey = "physics" | "chemistry" | "maths";

interface ChapterItem {
  id: string;
  name: string;
  done: boolean;
}

const INITIAL_SYLLABUS: Record<SubjectKey, ChapterItem[]> = {
  physics: [
    { id: "p1", name: "Electrostatics", done: true },
    { id: "p2", name: "Current Electricity", done: true },
    { id: "p3", name: "Moving Charges & Magnetism", done: true },
    { id: "p4", name: "Electromagnetic Induction", done: false },
    { id: "p5", name: "Ray Optics & Instruments", done: false },
  ],
  chemistry: [
    { id: "c1", name: "Chemical Bonding", done: true },
    { id: "c2", name: "Thermodynamics", done: true },
    { id: "c3", name: "Aldehydes & Ketones", done: false },
    { id: "c4", name: "Coordination Compounds", done: true },
    { id: "c5", name: "Electrochemistry", done: false },
  ],
  maths: [
    { id: "m1", name: "Matrices & Determinants", done: true },
    { id: "m2", name: "Definite Integration", done: false },
    { id: "m3", name: "Differential Equations", done: false },
    { id: "m4", name: "Vectors & 3D Geometry", done: true },
    { id: "m5", name: "Probability", done: false },
  ],
};

interface Flashcard {
  id: string;
  subject: string;
  tag: string;
  prompt: string;
  answer: string;
  tip: string;
}

const VAULT_CARDS: Flashcard[] = [
  {
    id: "v1",
    subject: "Physics",
    tag: "Formula Recall",
    prompt: "Parallel Axis Theorem for Moment of Inertia about an offset axis?",
    answer: "I = I_cm + M · d²",
    tip: "Mistake log: d is always the perpendicular distance from the center-of-mass axis, never from an arbitrary edge.",
  },
  {
    id: "v2",
    subject: "Chemistry",
    tag: "Mechanism Check",
    prompt: "Why does an SN1 reaction produce a racemic mixture on a chiral center?",
    answer: "It passes through a planar sp² carbocation, letting the nucleophile attack equally from front and back.",
    tip: "Exception note: Ion-pair shielding in real solvents can leave a slight inversion bias.",
  },
  {
    id: "v3",
    subject: "Maths",
    tag: "Error Pattern",
    prompt: "Which priority order decides u(x) in Integration by Parts?",
    answer: "ILATE — Inverse, Logarithmic, Algebraic, Trigonometric, Exponential.",
    tip: "Whenever ln(x) appears alone, pair it with 1 as dv so the integral collapses cleanly.",
  },
  {
    id: "v4",
    subject: "Physics",
    tag: "Quick Check",
    prompt: "Condition for pure rolling without slipping down an incline?",
    answer: "v_cm = ω · R  and  a_cm = α · R",
    tip: "Static friction acts here without doing net work at the instantaneous contact point.",
  },
];

type RecallRating = "again" | "hard" | "good" | "easy";

const QUICK_JUMPS = [
  { id: "lockdown", label: "01 · Lockdown" },
  { id: "midnight", label: "02 · 12:00 AM Reset" },
  { id: "readiness", label: "03 · Readiness" },
  { id: "vault", label: "04 · Study Vault" },
];

const INITIAL_MINUTES = 1410; // 11:30 PM Day 1
const MIDNIGHT_MARK = 1440; // 12:00 AM Day 2

function formatTrackTime(totalMinutes: number) {
  const isDay2 = totalMinutes >= MIDNIGHT_MARK;
  const normalized = totalMinutes % 1440;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return {
    dayLabel: isDay2 ? "DAY 2" : "DAY 1",
    timeText: `${String(hours12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${period}`,
    isDay2,
  };
}

/* ============================================================================
   COMPONENT
   ============================================================================ */

export function FeaturesExperience() {
  /* ---------------- 01: Strict Lockdown Guard ---------------- */
  const [lockSeconds, setLockSeconds] = React.useState(25 * 60);
  const [isRunning, setIsRunning] = React.useState(false);
  const [strictEnabled, setStrictEnabled] = React.useState(true);
  const [tabSwitches, setTabSwitches] = React.useState(0);
  const [shieldActive, setShieldActive] = React.useState(false);
  const [lastGuardNote, setLastGuardNote] = React.useState<string>(
    "Start the timer, then switch browser tabs or simulate a switch below.",
  );

  React.useEffect(() => {
    if (!isRunning || shieldActive) return;
    const id = window.setInterval(() => {
      setLockSeconds((s) => (s > 0 ? s - 1 : 25 * 60));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, shieldActive]);

  const triggerDistractionShield = React.useCallback((sourceLabel: string) => {
    setTabSwitches((prev) => prev + 1);
    setShieldActive(true);
    setLastGuardNote(`Blocked (${sourceLabel}) — active session paused safely.`);
  }, []);

  React.useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && isRunning && strictEnabled) {
        triggerDistractionShield("tab switched");
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [isRunning, strictEnabled, triggerDistractionShield]);

  const lockDisplay = `${String(Math.floor(lockSeconds / 60)).padStart(
    2,
    "0",
  )}:${String(lockSeconds % 60).padStart(2, "0")}`;

  /* ---------------- 02: 12:00 AM Scrubber ---------------- */
  const [trackMinutes, setTrackMinutes] = React.useState(INITIAL_MINUTES);
  const clockState = formatTrackTime(trackMinutes);
  const sessionStart = 1410; // 11:30 PM Day 1
  const sessionEnd = Math.min(Math.max(trackMinutes, 1415), 1530); // up to 01:30 AM Day 2
  const day1SplitMins = Math.max(0, Math.min(sessionEnd, MIDNIGHT_MARK) - sessionStart);
  const day2SplitMins = Math.max(0, sessionEnd - MIDNIGHT_MARK);

  /* ---------------- 03: Exam Readiness Matrix ---------------- */
  const [activeSubject, setActiveSubject] =
    React.useState<SubjectKey>("physics");
  const [syllabus, setSyllabus] =
    React.useState<Record<SubjectKey, ChapterItem[]>>(INITIAL_SYLLABUS);

  const toggleChapter = (subject: SubjectKey, id: string) => {
    setSyllabus((prev) => ({
      ...prev,
      [subject]: prev[subject].map((ch) =>
        ch.id === id ? { ...ch, done: !ch.done } : ch,
      ),
    }));
  };

  const subjectChapters = syllabus[activeSubject];
  const subjectDone = subjectChapters.filter((c) => c.done).length;
  const subjectPct = Math.round((subjectDone / subjectChapters.length) * 100);

  const allChapters = [
    ...syllabus.physics,
    ...syllabus.chemistry,
    ...syllabus.maths,
  ];
  const overallPct = Math.round(
    (allChapters.filter((c) => c.done).length / allChapters.length) * 100,
  );

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - subjectPct / 100);

  const readinessTier =
    subjectPct >= 80
      ? { label: "Exam Ready", color: "text-cyan-300 border-cyan-400/30 bg-cyan-400/10" }
      : subjectPct >= 50
        ? { label: "Building Momentum", color: "text-violet-200 border-violet-400/30 bg-violet-500/15" }
        : { label: "Needs Revision", color: "text-zinc-300 border-white/15 bg-white/[0.06]" };

  /* ---------------- 04: Study Vault Active Recall ---------------- */
  const [cardIndex, setCardIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);
  const [ratings, setRatings] = React.useState<Record<string, RecallRating>>({});

  const currentCard = VAULT_CARDS[cardIndex];
  const masteredCount = Object.values(ratings).filter(
    (r) => r === "good" || r === "easy",
  ).length;

  const handleRateCard = (rating: RecallRating) => {
    setRatings((prev) => ({ ...prev, [currentCard.id]: rating }));
    setFlipped(false);
    window.setTimeout(() => {
      setCardIndex((prev) => (prev + 1) % VAULT_CARDS.length);
    }, 180);
  };

  const handleResetDeck = () => {
    setRatings({});
    setFlipped(false);
    setCardIndex(0);
  };

  return (
    <div className="relative bg-[#050508] text-zinc-100">
      {/* =====================================================================
          HERO HEADER (Safe top padding below fixed glass navbar)
         ===================================================================== */}
      <section className="relative overflow-hidden px-4 pb-16 pt-32 sm:px-6 sm:pb-20 sm:pt-36 lg:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-0 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-violet-700/[0.14] blur-[120px]" />
          <div className="bg-halftone-violet absolute inset-0 opacity-70" />
        </div>

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: STUDYOS_EASE }}
            className="font-mono text-[11px] uppercase tracking-[0.26em] text-zinc-400"
          >
            Interactive Product Tour · 01–04
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.7, delay: 0.08, ease: STUDYOS_EASE }}
            className="font-editorial mt-4 text-[clamp(2.6rem,6.5vw,4.8rem)] leading-[1.04] tracking-[-0.02em] text-white"
          >
            Test the system before you{" "}
            <em className="italic text-violet-200">sign in.</em>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16, ease: STUDYOS_EASE }}
            className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base"
          >
            Four live interactive modules wired straight into browser state—no
            screenshots, no video loops. Click, drag, flip, and switch tabs.
          </motion.p>

          {/* Clean Jump Navigation */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.24, ease: STUDYOS_EASE }}
            className="mt-8 flex flex-wrap items-center justify-center gap-2"
          >
            {QUICK_JUMPS.map((jump) => (
              <a
                key={jump.id}
                href={`#${jump.id}`}
                className="rounded-full border border-white/[0.1] bg-white/[0.03] px-3.5 py-1.5 font-mono text-[11px] text-zinc-300 transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
              >
                {jump.label}
              </a>
            ))}
          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          01 · STRICT LOCKDOWN GUARD (Real Visibility API Listener)
         ===================================================================== */}
      <section
        id="lockdown"
        className="mx-auto max-w-6xl scroll-mt-28 px-4 pb-20 sm:px-6 lg:px-8"
      >
        <BlurReveal>
          <div className="overflow-hidden border border-white/[0.1] bg-[#08080D]">
            {/* Top Technical Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#050508] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 sm:px-7">
              <span>01 · Strict Lockdown Guard</span>
              <span className="inline-flex items-center gap-2 text-cyan-300">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isRunning && !shieldActive
                      ? "animate-pulse bg-cyan-300"
                      : "bg-zinc-600"
                  }`}
                />
                {shieldActive
                  ? "DISTRACTION BLOCKED"
                  : isRunning
                    ? "GUARD ENGAGED"
                    : "STANDBY"}
              </span>
            </div>

            <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-12 lg:items-center">
              {/* Left Copy & Controls */}
              <div className="lg:col-span-5">
                <h2 className="font-editorial text-3xl leading-[1.08] text-white sm:text-4xl">
                  Leave the tab, keep the{" "}
                  <em className="italic text-violet-200">accountability.</em>
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                  Real browser <code className="font-mono text-zinc-200">visibilitychange</code> detection watches active focus sessions. Switch to another tab after pressing Start, or tap simulate to see the shield lock in.
                </p>

                <div className="mt-6 flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#050508] px-4 py-3">
                  <div className="flex items-center gap-2.5 text-sm text-zinc-200">
                    {strictEnabled ? (
                      <Lock className="h-4 w-4 text-cyan-300" />
                    ) : (
                      <Unlock className="h-4 w-4 text-zinc-500" />
                    )}
                    <span>Strict Mode Guard</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStrictEnabled((v) => !v)}
                    className={`rounded-full px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                      strictEnabled
                        ? "bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-400/35"
                        : "bg-white/[0.06] text-zinc-400 ring-1 ring-white/10"
                    }`}
                  >
                    {strictEnabled ? "ON" : "OFF"}
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!strictEnabled) return;
                      if (!isRunning) setIsRunning(true);
                      triggerDistractionShield("simulated switch");
                    }}
                    disabled={!strictEnabled}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:bg-white/[0.08] disabled:opacity-40 cursor-pointer"
                  >
                    <EyeOff className="h-3.5 w-3.5 text-violet-300" />
                    <span>Simulate tab switch</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsRunning(false);
                      setShieldActive(false);
                      setLockSeconds(25 * 60);
                      setTabSwitches(0);
                      setLastGuardNote(
                        "Reset complete. Start again to arm the tab listener.",
                      );
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs text-zinc-400 transition-colors hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Right Interactive Timer Frame */}
              <div className="relative overflow-hidden rounded-[24px] border border-white/[0.1] bg-[#050508] p-6 sm:p-8 lg:col-span-7">
                <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
                  <span>PHYSICS · ELECTROSTATICS</span>
                  <span>SWITCHES: {tabSwitches}</span>
                </div>

                <div className="my-8 text-center">
                  <p className="font-mono text-[clamp(3.2rem,8vw,5.2rem)] font-bold tracking-tight text-white">
                    {lockDisplay}
                  </p>
                  <div className="mx-auto mt-4 h-1 max-w-xs overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-400 to-cyan-300 transition-all duration-500"
                      style={{
                        width: `${((25 * 60 - lockSeconds) / (25 * 60)) * 100}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsRunning((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200 cursor-pointer"
                  >
                    {isRunning ? (
                      <>
                        <Pause className="h-4 w-4" />
                        <span>Pause Session</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        <span>Start Focus Run</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-6 border-t border-white/[0.07] pt-3.5 text-center font-mono text-[11px] text-zinc-400">
                  {lastGuardNote}
                </p>

                {/* Distraction Shield Overlay */}
                <AnimatePresence>
                  {shieldActive && (
                    <motion.div
                      initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
                      animate={{ opacity: 1, backdropFilter: "blur(12px)" }}
                      exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
                      transition={{ duration: 0.24, ease: STUDYOS_EASE }}
                      className="absolute inset-0 flex flex-col items-center justify-center bg-[#050508]/88 p-6 text-center"
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/40 bg-violet-500/15">
                        <ShieldCheck className="h-6 w-6 text-violet-200" />
                      </div>
                      <h3 className="font-editorial mt-4 text-3xl text-white">
                        Distraction Blocked.
                      </h3>
                      <p className="mt-2 max-w-xs text-sm text-zinc-400">
                        Focus streak protected. Your timer paused at{" "}
                        <span className="font-mono text-zinc-200">
                          {lockDisplay}
                        </span>{" "}
                        the moment you left.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setShieldActive(false);
                          setLastGuardNote("Returned cleanly. Session resumed.");
                        }}
                        className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-200 cursor-pointer"
                      >
                        <span>Resume Focus</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          02 · LIVE DAY & 12:00 AM MIDNIGHT SCRUBBER
         ===================================================================== */}
      <section
        id="midnight"
        className="mx-auto max-w-6xl scroll-mt-28 px-4 pb-20 sm:px-6 lg:px-8"
      >
        <BlurReveal>
          <div className="overflow-hidden border border-white/[0.1] bg-[#08080D]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#050508] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 sm:px-7">
              <span>02 · Live 12:00 AM Auto-Reset Scrubber</span>
              <span
                className={
                  clockState.isDay2 ? "text-cyan-300" : "text-violet-300"
                }
              >
                {clockState.dayLabel} · {clockState.timeText}
              </span>
            </div>

            <div className="p-6 sm:p-9">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div className="max-w-xl">
                  <h2 className="font-editorial text-3xl leading-[1.08] text-white sm:text-4xl">
                    Drag across <em className="italic text-violet-200">midnight.</em>
                  </h2>
                  <p className="mt-2.5 text-sm text-zinc-400">
                    Recurring habits uncheck cleanly at 12:00 AM. One-time
                    homework stays marked complete, and an overnight focus run
                    splits into two exact daily logs.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTrackMinutes(1410)}
                    className={`rounded-full border px-3.5 py-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                      !clockState.isDay2
                        ? "border-violet-400/50 bg-violet-500/15 text-violet-200"
                        : "border-white/10 text-zinc-400 hover:text-white"
                    }`}
                  >
                    11:30 PM
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrackMinutes(1440)}
                    className={`rounded-full border px-3.5 py-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                      trackMinutes === 1440
                        ? "border-cyan-400/50 bg-cyan-400/15 text-cyan-200"
                        : "border-white/10 text-zinc-400 hover:text-white"
                    }`}
                  >
                    Jump 12:00 AM
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrackMinutes(1530)}
                    className={`rounded-full border px-3.5 py-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                      trackMinutes === 1530
                        ? "border-cyan-400/50 bg-cyan-400/15 text-cyan-200"
                        : "border-white/10 text-zinc-400 hover:text-white"
                    }`}
                  >
                    01:30 AM
                  </button>
                </div>
              </div>

              {/* lo-rain-inspired Interactive Slider Strip */}
              <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#050508] p-5 sm:p-6">
                <div className="flex items-center justify-between font-mono text-[11px] text-zinc-500">
                  <span>06:00 PM (D1)</span>
                  <span className="inline-flex items-center gap-1.5 text-cyan-300">
                    <RefreshCw
                      className={`h-3 w-3 ${
                        clockState.isDay2 ? "rotate-180 transition-transform duration-500" : ""
                      }`}
                    />
                    12:00 AM RESET
                  </span>
                  <span>08:00 AM (D2)</span>
                </div>

                <input
                  type="range"
                  min={1080}
                  max={1920}
                  step={15}
                  value={trackMinutes}
                  aria-label="Scrub time across midnight"
                  onChange={(e) => setTrackMinutes(Number(e.target.value))}
                  className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-gradient-to-r from-violet-900/70 via-violet-400/60 to-cyan-400/60 accent-white"
                />

                {/* Result Columns */}
                <div className="mt-7 grid gap-4 md:grid-cols-2">
                  {/* Daily Habits vs One-Time Homework */}
                  <div className="space-y-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                      Routine State · {clockState.dayLabel}
                    </p>

                    {[
                      {
                        label: "Morning Formula Revision",
                        type: "Daily Habit",
                        recurring: true,
                      },
                      {
                        label: "Mistake-Log Review",
                        type: "Daily Habit",
                        recurring: true,
                      },
                      {
                        label: "Rotational Motion DPP-04",
                        type: "One-Time HW",
                        recurring: false,
                      },
                    ].map((task) => {
                      const isChecked = task.recurring ? !clockState.isDay2 : true;
                      return (
                        <div
                          key={task.label}
                          className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#0B0B11] px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
                                isChecked
                                  ? "border-cyan-300/70 bg-cyan-400/20 text-cyan-200"
                                  : "border-white/25 bg-transparent"
                              }`}
                            >
                              {isChecked && <Check className="h-3 w-3" />}
                            </span>
                            <span
                              className={
                                isChecked ? "text-zinc-400 line-through" : "text-white font-medium"
                              }
                            >
                              {task.label}
                            </span>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                              task.recurring
                                ? "bg-violet-500/15 text-violet-200"
                                : "bg-white/[0.06] text-zinc-300"
                            }`}
                          >
                            {task.recurring && clockState.isDay2
                              ? "Reset Fresh"
                              : task.type}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Midnight Focus Session Auto-Split */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-[#0B0B11] p-4">
                    <div>
                      <div className="flex items-center justify-between">
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                          Overnight Timer Split
                        </p>
                        <Clock className="h-3.5 w-3.5 text-cyan-300" />
                      </div>
                      <p className="mt-2 text-sm text-zinc-300">
                        Active run started at{" "}
                        <span className="font-mono text-white">11:30 PM</span>
                      </p>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#050508] px-3 py-2 font-mono text-xs">
                        <span className="text-zinc-400">Day 1 Log</span>
                        <span className="text-violet-200">
                          {day1SplitMins} min
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#050508] px-3 py-2 font-mono text-xs">
                        <span className="text-zinc-400">Day 2 Log</span>
                        <span className="text-cyan-300">
                          {day2SplitMins} min
                        </span>
                      </div>
                    </div>

                    <p className="mt-3 text-[11px] text-zinc-500">
                      {clockState.isDay2
                        ? "Split applied cleanly across midnight — zero lost minutes."
                        : "Drag past 12:00 AM to trigger the automatic day split."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          03 · EXAM READINESS MATRIX
         ===================================================================== */}
      <section
        id="readiness"
        className="mx-auto max-w-6xl scroll-mt-28 px-4 pb-20 sm:px-6 lg:px-8"
      >
        <BlurReveal>
          <div className="overflow-hidden border border-white/[0.1] bg-[#08080D]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#050508] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 sm:px-7">
              <span>03 · Exam Readiness Matrix</span>
              <span>OVERALL SYLLABUS: {overallPct}%</span>
            </div>

            <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-12 lg:items-center">
              {/* Left Subject Tabs & Checklist */}
              <div className="lg:col-span-7">
                <h2 className="font-editorial text-3xl leading-[1.08] text-white sm:text-4xl">
                  Every chapter rolls up{" "}
                  <em className="italic text-violet-200">live.</em>
                </h2>
                <p className="mt-2 text-sm text-zinc-400">
                  Toggle chapters below to watch your readiness gauge and status
                  tier recalculate immediately.
                </p>

                {/* Subject Switcher */}
                <div className="mt-6 inline-flex rounded-full border border-white/[0.09] bg-[#050508] p-1">
                  {(["physics", "chemistry", "maths"] as SubjectKey[]).map(
                    (subj) => {
                      const active = activeSubject === subj;
                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => setActiveSubject(subj)}
                          className={`relative rounded-full px-4 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                            active
                              ? "text-[#09090B]"
                              : "text-zinc-400 hover:text-white"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="features-subject-pill"
                              transition={{
                                type: "spring",
                                stiffness: 380,
                                damping: 30,
                              }}
                              className="absolute inset-0 rounded-full bg-white"
                            />
                          )}
                          <span className="relative z-10">{subj}</span>
                        </button>
                      );
                    },
                  )}
                </div>

                {/* Chapter List */}
                <div className="mt-5 divide-y divide-white/[0.07] border-y border-white/[0.07]">
                  {subjectChapters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleChapter(activeSubject, ch.id)}
                      className="flex w-full items-center justify-between py-3.5 text-left text-sm transition-colors hover:text-white cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-3">
                        <CheckCircle2
                          className={`h-4 w-4 transition-colors ${
                            ch.done ? "text-cyan-300" : "text-zinc-700"
                          }`}
                        />
                        <span
                          className={
                            ch.done ? "text-white font-medium" : "text-zinc-400"
                          }
                        >
                          {ch.name}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                        {ch.done ? "Done" : "Pending"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Right SVG Readiness Arc */}
              <div className="flex flex-col items-center justify-center rounded-[24px] border border-white/[0.08] bg-[#050508] p-8 text-center lg:col-span-5">
                <div className="relative h-40 w-40">
                  <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                    <circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="9"
                    />
                    <motion.circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke="url(#readinessGrad)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      animate={{ strokeDashoffset: dashOffset }}
                      transition={{ duration: 0.45, ease: STUDYOS_EASE }}
                    />
                    <defs>
                      <linearGradient
                        id="readinessGrad"
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="100%"
                      >
                        <stop offset="0%" stopColor="#A78BFA" />
                        <stop offset="100%" stopColor="#67E8F9" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-3xl font-bold text-white">
                      {subjectPct}%
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-widest text-zinc-500">
                      {activeSubject}
                    </span>
                  </div>
                </div>

                <span
                  className={`mt-6 rounded-full border px-3.5 py-1 font-mono text-[10px] uppercase tracking-wider ${readinessTier.color}`}
                >
                  {readinessTier.label}
                </span>

                <p className="mt-3 text-xs text-zinc-400">
                  {subjectDone} of {subjectChapters.length} chapters ticked in{" "}
                  <span className="capitalize text-zinc-200">
                    {activeSubject}
                  </span>
                </p>

                <div className="mt-6 w-full border-t border-white/[0.07] pt-4 text-left">
                  <div className="flex justify-between font-mono text-[10px] text-zinc-500">
                    <span>COMBINED PROGRESS</span>
                    <span className="text-zinc-200">{overallPct}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-400 to-cyan-300 transition-all duration-300"
                      style={{ width: `${overallPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          04 · STUDY VAULT ACTIVE RECALL (3D Flip Flashcards)
         ===================================================================== */}
      <section
        id="vault"
        className="mx-auto max-w-6xl scroll-mt-28 px-4 pb-24 sm:px-6 lg:px-8"
      >
        <BlurReveal>
          <div className="overflow-hidden border border-white/[0.1] bg-[#08080D]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#050508] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 sm:px-7">
              <span>04 · Study Vault Active Recall</span>
              <span>
                MASTERED: {masteredCount} / {VAULT_CARDS.length}
              </span>
            </div>

            <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                  <Layers className="h-4 w-4 text-violet-300" />
                </div>
                <h2 className="font-editorial mt-4 text-3xl leading-[1.08] text-white sm:text-4xl">
                  Recall first. Reveal{" "}
                  <em className="italic text-violet-200">second.</em>
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                  Your private flashcards and mistake-log cards stay strictly
                  inside your Study Vault—never shared with coaching accounts.
                  Click the card to flip it, then rate your recall.
                </p>

                <div className="mt-6 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-200 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{flipped ? "Show Prompt" : "Flip Card"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDeck}
                    className="rounded-full border border-white/[0.12] px-4 py-2.5 text-xs text-zinc-300 transition-colors hover:border-white/25 hover:text-white cursor-pointer"
                  >
                    Reset Deck
                  </button>
                </div>
              </div>

              {/* 3D Y-Axis Flip Card */}
              <div className="lg:col-span-7">
                <div
                  style={{ perspective: "1200px" }}
                  className="mx-auto w-full max-w-lg"
                >
                  <motion.div
                    onClick={() => setFlipped((f) => !f)}
                    animate={{ rotateY: flipped ? 180 : 0 }}
                    transition={{ duration: 0.52, ease: STUDYOS_EASE }}
                    style={{ transformStyle: "preserve-3d" }}
                    className="relative h-72 w-full cursor-pointer sm:h-80"
                  >
                    {/* Front Face */}
                    <div
                      style={{ backfaceVisibility: "hidden" }}
                      className="absolute inset-0 flex flex-col justify-between rounded-[26px] border border-white/[0.12] bg-[#0B0B14] p-7 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest">
                        <span className="text-violet-300">
                          {currentCard.subject} · {currentCard.tag}
                        </span>
                        <span className="text-zinc-500">
                          0{cardIndex + 1} / 0{VAULT_CARDS.length}
                        </span>
                      </div>

                      <p className="font-editorial text-2xl leading-[1.2] text-white sm:text-[28px]">
                        {currentCard.prompt}
                      </p>

                      <div className="flex items-center justify-between text-xs text-zinc-500">
                        <span>Tap card to reveal answer</span>
                        <span className="font-mono text-[10px] uppercase text-zinc-400">
                          Private Vault
                        </span>
                      </div>
                    </div>

                    {/* Back Face */}
                    <div
                      style={{
                        backfaceVisibility: "hidden",
                        transform: "rotateY(180deg)",
                      }}
                      className="absolute inset-0 flex flex-col justify-between rounded-[26px] border border-violet-400/35 bg-[#0D0D1A] p-7 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)]"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest">
                        <span className="text-cyan-300">Answer &amp; Note</span>
                        <span className="text-zinc-500">
                          {currentCard.subject}
                        </span>
                      </div>

                      <div>
                        <p className="text-lg font-medium leading-snug text-white sm:text-xl">
                          {currentCard.answer}
                        </p>
                        <p className="mt-3 rounded-xl border border-white/[0.08] bg-[#050508] p-3 text-xs leading-relaxed text-zinc-400">
                          {currentCard.tip}
                        </p>
                      </div>

                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="grid grid-cols-4 gap-2"
                      >
                        {(
                          [
                            { key: "again", label: "Again" },
                            { key: "hard", label: "Hard" },
                            { key: "good", label: "Good" },
                            { key: "easy", label: "Easy" },
                          ] as { key: RecallRating; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => handleRateCard(opt.key)}
                            className={`rounded-xl border py-2 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                              opt.key === "easy" || opt.key === "good"
                                ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/20"
                                : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                </div>

                {/* Deck Dot Indicators */}
                <div className="mt-5 flex items-center justify-center gap-2">
                  {VAULT_CARDS.map((card, i) => {
                    const r = ratings[card.id];
                    const dotColor =
                      i === cardIndex
                        ? "bg-white w-6"
                        : r === "good" || r === "easy"
                          ? "bg-cyan-300 w-2"
                          : r
                            ? "bg-violet-400 w-2"
                            : "bg-white/20 w-2";
                    return (
                      <button
                        key={card.id}
                        type="button"
                        aria-label={`Open card ${i + 1}`}
                        onClick={() => {
                          setFlipped(false);
                          setCardIndex(i);
                        }}
                        className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${dotColor}`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          BOTTOM BRIDGE CTA
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="flex flex-col items-center justify-between gap-6 border-t border-white/[0.1] pt-12 text-center sm:flex-row sm:text-left">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                Next Up
              </p>
              <h3 className="font-editorial mt-1.5 text-3xl text-white sm:text-4xl">
                Ready to run it on your{" "}
                <em className="italic text-violet-200">own syllabus?</em>
              </h3>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/for-students"
                className="rounded-full border border-white/[0.14] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/30"
              >
                Explore Student OS
              </Link>
              <Link
                href="/register?role=student"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200"
              >
                <span>Start Free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </BlurReveal>
      </section>
    </div>
  );
}