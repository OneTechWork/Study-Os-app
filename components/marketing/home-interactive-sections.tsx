"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  KeyRound,
  Layers,
  Lock,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Timer,
  Users,
  Zap,
} from "lucide-react";
import {
  AURORA_EASE,
  AuroraReveal,
  PerspectiveHeroStage,
  SpotlightGlassCard,
} from "./motion-primitives";

export function HomeInteractiveSections() {
  // 1. Hero Dual-Portal Mode + Interactive Controls
  const [heroMode, setHeroMode] = React.useState<"student" | "institute">(
    "student",
  );
  const [timerRunning, setTimerRunning] = React.useState(true);
  const [secondsLeft, setSecondsLeft] = React.useState(44 * 60 + 52);
  const [studentTasks, setStudentTasks] = React.useState([
    {
      id: "t1",
      title: "Rotational Motion DPP-04",
      tag: "Coaching Synced",
      done: true,
    },
    {
      id: "t2",
      title: "Organic Named Reactions Revision",
      tag: "Daily 12 AM Routine",
      done: false,
    },
    {
      id: "t3",
      title: "Electrostatics PYQ Set (30 Qs)",
      tag: "Self-Study Goal",
      done: false,
    },
  ]);

  // Institute Hero Simulation State
  const [broadcastSent, setBroadcastSent] = React.useState(false);

  // 2. Chaos vs System Toggle
  const [systemView, setSystemView] = React.useState<"system" | "chaos">(
    "system",
  );

  // 3. Bento Interactive Midnight Reset State
  const [clockLabel, setClockLabel] = React.useState("11:59 PM");
  const [midnightHabits, setMidnightHabits] = React.useState([
    { id: "h1", label: "Morning Formula Recall (20m)", done: true, recurring: true },
    { id: "h2", label: "Evening Error-Log Review", done: true, recurring: true },
    { id: "h3", label: "Physics Ch-4 Assignment", done: true, recurring: false },
  ]);
  const [resetFlash, setResetFlash] = React.useState(false);

  // 4. Bento Interactive Readiness Chapters
  const [chapters, setChapters] = React.useState([
    { id: "c1", name: "Electrostatics", done: true },
    { id: "c2", name: "Current Electricity", done: true },
    { id: "c3", name: "Magnetism", done: true },
    { id: "c4", name: "EMI & AC", done: false },
  ]);

  // 5. Sync Bridge Live Pulse Simulation
  const [syncPulseActive, setSyncPulseActive] = React.useState(false);

  React.useEffect(() => {
    if (!timerRunning || heroMode !== "student") return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 45 * 60));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, heroMode]);

  const formattedTimer = React.useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, [secondsLeft]);

  const readinessPercent = Math.round(
    (chapters.filter((c) => c.done).length / chapters.length) * 100,
  );

  const triggerMidnightReset = () => {
    setResetFlash(true);
    setClockLabel("12:00 AM");
    setMidnightHabits((prev) =>
      prev.map((h) => (h.recurring ? { ...h, done: false } : h)),
    );
    window.setTimeout(() => {
      setResetFlash(false);
    }, 900);
  };

  const triggerSyncDemo = () => {
    setSyncPulseActive(true);
    window.setTimeout(() => {
      setSyncPulseActive(false);
    }, 1800);
  };

  return (
    <div className="relative">
      {/* =====================================================================
          ADAPTIVE DUAL-AURA AMBIENT LIGHTING
         ===================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <motion.div
          animate={{
            background:
              heroMode === "student"
                ? "radial-gradient(circle, rgba(34,211,238,0.16) 0%, rgba(139,92,246,0.12) 45%, transparent 72%)"
                : "radial-gradient(circle, rgba(139,92,246,0.22) 0%, rgba(168,85,247,0.12) 45%, transparent 72%)",
          }}
          transition={{ duration: 0.9 }}
          className="absolute -top-44 left-1/2 h-[600px] w-[1040px] -translate-x-1/2 blur-3xl"
        />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
      </div>

      {/* =====================================================================
          1. HERO SECTION + 3D PERSPECTIVE LIVE APP STAGE
         ===================================================================== */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-16 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: AURORA_EASE }}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-200 shadow-[0_0_28px_rgba(139,92,246,0.22)] backdrop-blur-xl"
          >
            <Radio className="h-3.5 w-3.5 text-cyan-300" />
            <span>Student Self-Study OS + Coaching Command Center</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.08, ease: AURORA_EASE }}
            className="mt-6 bg-gradient-to-b from-white via-white to-slate-300 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-6xl lg:leading-[1.08]"
          >
            Every Student Has Goals.{" "}
            <span className="bg-gradient-to-r from-cyan-300 via-violet-300 to-purple-300 bg-clip-text text-transparent">
              Few Have a System.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16, ease: AURORA_EASE }}
            className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-lg"
          >
            Strict Lockdown focus timers, midnight auto-resetting routines,
            chapter-wise exam readiness, and 1-tap coaching batch sync—unified
            into one Midnight Aurora workspace.
          </motion.p>

          {/* Dual Primary CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.24, ease: AURORA_EASE }}
            className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row"
          >
            <Link
              href="/register?role=student"
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-cyan-300/45 bg-gradient-to-r from-cyan-500/25 via-violet-600 to-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_32px_rgba(139,92,246,0.5),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all hover:scale-[1.01] hover:brightness-110 active:scale-[0.98] sm:w-auto"
            >
              <GraduationCap className="h-4 w-4 text-cyan-200" />
              <span>Start as Student — Free</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/register/institute"
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-slate-100 backdrop-blur-xl transition-all hover:border-violet-400/50 hover:bg-violet-500/15 active:scale-[0.98] sm:w-auto"
            >
              <Building2 className="h-4 w-4 text-violet-300" />
              <span>Register Your Institute</span>
            </Link>
          </motion.div>
        </div>

        {/* 3D Perspective Live Interactive OS Stage */}
        <PerspectiveHeroStage>
          <div className="rounded-[30px] bg-gradient-to-b from-white/25 via-violet-500/20 to-white/5 p-[1.5px] shadow-[0_32px_100px_-20px_rgba(0,0,0,0.92),0_0_70px_-15px_rgba(139,92,246,0.35)]">
            <div className="overflow-hidden rounded-[28.5px] bg-[#080D1C]/95 backdrop-blur-2xl">
              {/* OS Window Header + Spring Portal Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.02] px-4 py-3.5 sm:px-6">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 font-mono text-xs text-slate-400">
                    {heroMode === "student"
                      ? "studyos.app/dashboard"
                      : "studyos.app/institute/dashboard"}
                  </span>
                </div>

                {/* Interactive Spring Switcher */}
                <div className="relative inline-flex rounded-xl border border-white/10 bg-white/[0.04] p-1">
                  <button
                    type="button"
                    onClick={() => setHeroMode("student")}
                    className={`relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      heroMode === "student"
                        ? "text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {heroMode === "student" && (
                      <motion.span
                        layoutId="hero-mode-pill"
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 30,
                        }}
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-500/35 to-violet-600 shadow-[0_0_18px_rgba(34,211,238,0.35)]"
                      />
                    )}
                    <GraduationCap className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">Student View</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setHeroMode("institute")}
                    className={`relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      heroMode === "institute"
                        ? "text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {heroMode === "institute" && (
                      <motion.span
                        layoutId="hero-mode-pill"
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 30,
                        }}
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 shadow-[0_0_18px_rgba(139,92,246,0.45)]"
                      />
                    )}
                    <Building2 className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">Institute View</span>
                  </button>
                </div>
              </div>

              {/* Interactive OS Body */}
              <AnimatePresence mode="wait">
                {heroMode === "student" ? (
                  <motion.div
                    key="student-stage"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: AURORA_EASE }}
                    className="grid gap-4 p-5 sm:p-7 lg:grid-cols-12"
                  >
                    {/* Left: Working Strict Lockdown Focus Widget */}
                    <div className="flex flex-col justify-between rounded-2xl border border-cyan-400/25 bg-gradient-to-b from-cyan-500/[0.08] to-white/[0.02] p-5 lg:col-span-5">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">
                            <Lock className="h-3 w-3" />
                            Strict Lockdown Active
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">
                            Deep Work 45m
                          </span>
                        </div>

                        <div className="mt-5 flex items-baseline justify-between">
                          <div className="font-mono text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                            {formattedTimer}
                          </div>
                          <button
                            type="button"
                            onClick={() => setTimerRunning((v) => !v)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-all hover:bg-white/20 active:scale-95 cursor-pointer"
                          >
                            {timerRunning ? (
                              <>
                                <Pause className="h-3.5 w-3.5 text-amber-300" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3.5 w-3.5 text-emerald-300" />
                                <span>Resume</span>
                              </>
                            )}
                          </button>
                        </div>

                        <p className="mt-2 text-xs text-slate-300">
                          Focus Subject:{" "}
                          <span className="font-semibold text-cyan-200">
                            Physics — Electrostatics
                          </span>
                        </p>
                      </div>

                      <div className="mt-5 rounded-xl border border-white/10 bg-black/30 p-3 text-[11px] text-slate-400">
                        Tab-switch guard engaged • Midnight auto-split enabled
                      </div>
                    </div>

                    {/* Right: Interactive Checklist & Synced Batch */}
                    <div className="flex flex-col justify-between gap-4 lg:col-span-7">
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                            Interactive Study Queue (Click to Complete)
                          </span>
                          <span className="font-mono text-xs text-emerald-300">
                            {studentTasks.filter((t) => t.done).length}/
                            {studentTasks.length} Done
                          </span>
                        </div>

                        <div className="mt-3.5 space-y-2.5">
                          {studentTasks.map((task) => (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() =>
                                setStudentTasks((prev) =>
                                  prev.map((item) =>
                                    item.id === task.id
                                      ? { ...item, done: !item.done }
                                      : item,
                                  ),
                                )
                              }
                              className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-left transition-all hover:border-cyan-400/35 hover:bg-white/[0.06] cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5">
                                <span
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                    task.done
                                      ? "border-emerald-400 bg-emerald-500/25 text-emerald-300"
                                      : "border-white/25 bg-transparent"
                                  }`}
                                >
                                  {task.done && <Check className="h-3.5 w-3.5" />}
                                </span>
                                <span
                                  className={`text-xs font-medium sm:text-sm ${
                                    task.done
                                      ? "text-slate-400 line-through"
                                      : "text-white"
                                  }`}
                                >
                                  {task.title}
                                </span>
                              </div>
                              <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-violet-300">
                                {task.tag}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                          <span className="text-[11px] text-slate-400">
                            Connected Coaching
                          </span>
                          <p className="mt-1 text-sm font-bold text-white">
                            Apex Science Academy
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-cyan-300">
                            Batch: JEE Morning • 05:00 PM
                          </p>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                          <span className="text-[11px] text-slate-400">
                            Weekly Study Streak
                          </span>
                          <p className="mt-1 font-mono text-sm font-bold text-emerald-300">
                            14 Days • 38.5 hrs Logged
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Top 8% Consistency Momentum
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="institute-stage"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: AURORA_EASE }}
                    className="grid gap-4 p-5 sm:p-7 lg:grid-cols-12"
                  >
                    {/* Left: Institute Sync Key & Live Broadcast Trigger */}
                    <div className="flex flex-col justify-between rounded-2xl border border-violet-400/30 bg-gradient-to-b from-violet-600/15 to-white/[0.02] p-5 lg:col-span-5">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-violet-200">
                            Institute Sync Key
                          </span>
                          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            128 Students Synced
                          </span>
                        </div>
                        <div className="mt-3 rounded-xl border border-violet-400/30 bg-black/35 px-4 py-3 font-mono text-2xl font-extrabold tracking-widest text-violet-300">
                          INST-94K2XP
                        </div>
                        <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                          One tap broadcasts homework, multi-day batch slots,
                          and lock-screen alerts to all connected students.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setBroadcastSent((v) => !v)}
                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-violet-300/40 bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] transition-all hover:brightness-110 active:scale-[0.98] cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>
                          {broadcastSent
                            ? "Push Alert Delivered to 128 Phones!"
                            : "Simulate Batch Push Broadcast"}
                        </span>
                      </button>
                    </div>

                    {/* Right: Cohort Diagnostic Telemetry */}
                    <div className="flex flex-col justify-between gap-4 lg:col-span-7">
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                            Live Batch Telemetry &amp; 360° Analytics
                          </span>
                          <span className="font-mono text-xs text-cyan-300">
                            {broadcastSent ? "94% Alert Reach" : "89% Avg Readiness"}
                          </span>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                            <span className="text-[11px] text-slate-400">
                              DPP Completion
                            </span>
                            <p className="mt-1 font-mono text-xl font-bold text-white">
                              {broadcastSent ? "94%" : "86%"}
                            </p>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                            <span className="text-[11px] text-slate-400">
                              Active Batches
                            </span>
                            <p className="mt-1 font-mono text-xl font-bold text-violet-300">
                              04
                            </p>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                            <span className="text-[11px] text-slate-400">
                              At-Risk Alerts
                            </span>
                            <p className="mt-1 font-mono text-xl font-bold text-amber-300">
                              03 Flagged
                            </p>
                          </div>
                        </div>

                        {broadcastSent && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mt-3.5 flex items-center gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
                          >
                            <Bell className="h-4 w-4 shrink-0 text-emerald-300" />
                            <span>
                              Lock-screen notification &amp; syllabus task synced
                              to JEE Morning Batch!
                            </span>
                          </motion.div>
                        )}
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs text-slate-300">
                        <strong className="text-white">
                          Reverse-Sync Database Triggers:
                        </strong>{" "}
                        Whenever a student checks off coaching homework or test
                        chapters, your cohort analytics update automatically.
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </PerspectiveHeroStage>
      </section>

      {/* =====================================================================
          2. CHAOS TO SYSTEM INTERACTIVE MORPH SECTION
         ===================================================================== */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <AuroraReveal>
          <div className="rounded-[28px] border border-white/10 bg-[#0A0F1E]/80 p-6 backdrop-blur-2xl sm:p-10">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-violet-300">
                  Why StudyOS Exists
                </span>
                <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                  From Scattered Study Chaos to One Unified OS
                </h2>
              </div>

              <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.04] p-1">
                <button
                  type="button"
                  onClick={() => setSystemView("chaos")}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    systemView === "chaos"
                      ? "bg-rose-500/20 text-rose-200 border border-rose-400/35"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Without StudyOS
                </button>
                <button
                  type="button"
                  onClick={() => setSystemView("system")}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    systemView === "system"
                      ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-[0_0_16px_rgba(139,92,246,0.4)]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  With StudyOS
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {systemView === "chaos" ? (
                <motion.div
                  key="chaos-grid"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25 }}
                  className="mt-7 grid gap-4 sm:grid-cols-3"
                >
                  <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.05] p-5">
                    <span className="text-xs font-semibold text-rose-300">
                      Lost Coaching Updates
                    </span>
                    <p className="mt-2 text-sm text-slate-300">
                      Homework PDFs, extra class timings, and test dates get
                      buried inside noisy WhatsApp chat threads.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.05] p-5">
                    <span className="text-xs font-semibold text-rose-300">
                      Fake Study Hours
                    </span>
                    <p className="mt-2 text-sm text-slate-300">
                      Basic timers keep running while you switch tabs to YouTube
                      or social feeds—giving zero real focus accountability.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.05] p-5">
                    <span className="text-xs font-semibold text-rose-300">
                      Blind Exam Preparation
                    </span>
                    <p className="mt-2 text-sm text-slate-300">
                      No clear chapter-by-chapter readiness score for students,
                      and zero visibility for teachers before test day.
                    </p>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="system-grid"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25 }}
                  className="mt-7 grid gap-4 sm:grid-cols-3"
                >
                  <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.06] p-5">
                    <span className="text-xs font-semibold text-cyan-300">
                      Direct Sync Key Pipeline
                    </span>
                    <p className="mt-2 text-sm text-slate-200">
                      Institute batches, homework, and tests land straight in
                      the student&apos;s timetable and task queue with push alerts.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-violet-400/25 bg-violet-500/[0.07] p-5">
                    <span className="text-xs font-semibold text-violet-300">
                      Strict Lockdown Discipline
                    </span>
                    <p className="mt-2 text-sm text-slate-200">
                      Tab-switch lockdown, custom completion alarms, and exact
                      midnight session splitting log verified deep work.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.06] p-5">
                    <span className="text-xs font-semibold text-emerald-300">
                      Live 360° Readiness Telemetry
                    </span>
                    <p className="mt-2 text-sm text-slate-200">
                      Every completed chapter and focus session updates exam
                      readiness for both the student and coaching mentor.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </AuroraReveal>
      </section>

      {/* =====================================================================
          3. ASYMMETRIC INTERACTIVE BENTO GRID
         ===================================================================== */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <AuroraReveal className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
            Interactive Core Engine
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Test How StudyOS Works — Right Here
          </h2>
          <p className="mt-3 text-sm text-slate-400 sm:text-base">
            Click inside any module below to experience midnight auto-resets,
            live syllabus readiness, and lock-screen push notifications.
          </p>
        </AuroraReveal>

        <div className="mt-12 grid gap-5 lg:grid-cols-12">
          {/* BENTO 1: Interactive 12:00 AM Midnight Reset */}
          <AuroraReveal className="lg:col-span-7">
            <SpotlightGlassCard
              spotlightColor="rgba(34, 211, 238, 0.16)"
              className="p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
                    <RefreshCw
                      className={`h-5 w-5 ${resetFlash ? "animate-spin" : ""}`}
                    />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      12:00 AM Auto-Resetting Routines
                    </h3>
                    <p className="text-xs text-slate-400">
                      Recurring habits reset at local midnight; one-time tasks
                      stay intact.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1 font-mono text-xs font-bold text-cyan-300">
                    {clockLabel}
                  </span>
                  <button
                    type="button"
                    onClick={triggerMidnightReset}
                    className="rounded-xl border border-cyan-300/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition-all hover:bg-cyan-500/25 active:scale-95 cursor-pointer"
                  >
                    Simulate 12:00 AM
                  </button>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {midnightHabits.map((habit) => (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() =>
                      setMidnightHabits((prev) =>
                        prev.map((item) =>
                          item.id === habit.id
                            ? { ...item, done: !item.done }
                            : item,
                        ),
                      )
                    }
                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-left text-xs transition-colors hover:border-white/20 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          habit.done
                            ? "border-emerald-400 bg-emerald-500/25 text-emerald-300"
                            : "border-white/25"
                        }`}
                      >
                        {habit.done && <Check className="h-3 w-3" />}
                      </span>
                      <span
                        className={
                          habit.done
                            ? "text-slate-400 line-through"
                            : "font-medium text-white"
                        }
                      >
                        {habit.label}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                        habit.recurring
                          ? "bg-cyan-500/15 text-cyan-300"
                          : "bg-violet-500/15 text-violet-300"
                      }`}
                    >
                      {habit.recurring ? "Daily Routine" : "One-Time Homework"}
                    </span>
                  </button>
                ))}
              </div>
            </SpotlightGlassCard>
          </AuroraReveal>

          {/* BENTO 2: Lock-Screen Push Notification Preview */}
          <AuroraReveal delay={0.08} className="lg:col-span-5">
            <SpotlightGlassCard
              spotlightColor="rgba(168, 85, 247, 0.18)"
              className="p-6 sm:p-7"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Lock-Screen Web Push
                  </h3>
                  <p className="text-xs text-slate-400">
                    Tab-safe alerts that never break running focus timers.
                  </p>
                </div>
              </div>

              {/* Mobile Notification Cards */}
              <div className="mt-5 space-y-2.5">
                <div className="rounded-2xl border border-white/15 bg-[#060913]/90 p-3.5 shadow-lg">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 font-semibold text-violet-300">
                      <Sparkles className="h-3 w-3" />
                      StudyOS • Coaching Alert
                    </span>
                    <span className="font-mono text-slate-500">now</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-white">
                    Physics Batch Starts in 15 Mins
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Rotational Motion • Room B-2 (Apex Academy)
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#060913]/75 p-3.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
                      <Clock className="h-3 w-3" />
                      StudyOS • Smart Reminder
                    </span>
                    <span className="font-mono text-slate-500">8:30 PM</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-white">
                    2 Chapters Left for Sunday Mock Test
                  </p>
                </div>
              </div>
            </SpotlightGlassCard>
          </AuroraReveal>

          {/* BENTO 3: Live Exam Readiness Calculator */}
          <AuroraReveal delay={0.1} className="lg:col-span-5">
            <SpotlightGlassCard
              spotlightColor="rgba(16, 185, 129, 0.16)"
              className="p-6 sm:p-7"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Exam Readiness Index
                  </h3>
                  <p className="text-xs text-slate-400">
                    Tap chapters to update live readiness %
                  </p>
                </div>
                <span className="font-mono text-2xl font-extrabold text-emerald-300">
                  {readinessPercent}%
                </span>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  animate={{ width: `${readinessPercent}%` }}
                  transition={{ type: "spring", stiffness: 260, damping: 26 }}
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-violet-500"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() =>
                      setChapters((prev) =>
                        prev.map((item) =>
                          item.id === ch.id
                            ? { ...item, done: !item.done }
                            : item,
                        ),
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      ch.done
                        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{ch.name}</span>
                  </button>
                ))}
              </div>
            </SpotlightGlassCard>
          </AuroraReveal>

          {/* BENTO 4: Animated Sync Key Fiber-Optic Bridge */}
          <AuroraReveal delay={0.14} className="lg:col-span-7">
            <SpotlightGlassCard
              spotlightColor="rgba(139, 92, 246, 0.18)"
              className="p-6 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Two-Way Sync Key Bridge
                  </h3>
                  <p className="text-xs text-slate-400">
                    Connect coaching batches and student workspaces with a
                    single code.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={triggerSyncDemo}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300/35 bg-violet-500/15 px-3.5 py-1.5 text-xs font-semibold text-violet-200 transition-all hover:bg-violet-500/25 active:scale-95 cursor-pointer"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{syncPulseActive ? "Syncing..." : "Trigger Sync"}</span>
                </button>
              </div>

              {/* Visual 3-Node Animated Pipeline */}
              <div className="mt-6 grid items-center gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3.5 text-center">
                  <Building2 className="mx-auto h-5 w-5 text-violet-300" />
                  <p className="mt-1.5 text-xs font-bold text-white">
                    Institute Portal
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Assigns Batch &amp; DPP
                  </p>
                </div>

                <div className="relative flex flex-col items-center justify-center py-2">
                  <div className="rounded-xl border border-white/15 bg-black/50 px-3 py-1.5 font-mono text-xs font-bold tracking-wider text-violet-300 shadow-[0_0_24px_rgba(139,92,246,0.3)]">
                    INST-94K2XP
                  </div>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      animate={{
                        x: syncPulseActive ? ["-100%", "100%"] : "0%",
                      }}
                      transition={{
                        duration: 0.9,
                        repeat: syncPulseActive ? 1 : 0,
                        ease: "easeInOut",
                      }}
                      className="h-full w-1/2 rounded-full bg-gradient-to-r from-violet-400 to-cyan-400"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-3.5 text-center">
                  <GraduationCap className="mx-auto h-5 w-5 text-cyan-300" />
                  <p className="mt-1.5 text-xs font-bold text-white">
                    Student Workspace
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Auto-Synced Live
                  </p>
                </div>
              </div>
            </SpotlightGlassCard>
          </AuroraReveal>
        </div>
      </section>

      {/* =====================================================================
          4. DUAL-PORTAL EXPLORE CARDS + PRIVACY TRUST
         ===================================================================== */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <AuroraReveal>
            <SpotlightGlassCard
              spotlightColor="rgba(34, 211, 238, 0.16)"
              className="flex flex-col justify-between p-7 sm:p-8"
            >
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-200">
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>For Self-Study &amp; Coaching Students</span>
                </div>
                <h3 className="mt-4 text-2xl font-bold text-white">
                  Personal Academic Workspace
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                  Subject hour targets, Strict Lockdown focus sessions, offline
                  Study Vault flashcards, and a strict privacy boundary where
                  your personal notes stay 100% yours.
                </p>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/for-students"
                  className="inline-flex items-center gap-2 rounded-xl border border-cyan-300/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-200 transition-all hover:bg-cyan-500/25"
                >
                  <span>Explore Student OS</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/register?role=student"
                  className="text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Create Student Account →
                </Link>
              </div>
            </SpotlightGlassCard>
          </AuroraReveal>

          <AuroraReveal delay={0.1}>
            <SpotlightGlassCard
              spotlightColor="rgba(139, 92, 246, 0.18)"
              className="flex flex-col justify-between p-7 sm:p-8"
            >
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-200">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>For Teachers &amp; Coaching Institutes</span>
                </div>
                <h3 className="mt-4 text-2xl font-bold text-white">
                  Coaching Institute Command Center
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                  Onboard students with a 6-character Sync Key, auto-sync
                  multi-day batch timetables, broadcast tests &amp; homework, and
                  inspect 360° student diagnostic reports.
                </p>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/for-institutes"
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-300/40 bg-violet-500/20 px-4 py-2.5 text-xs font-semibold text-violet-200 transition-all hover:bg-violet-500/30"
                >
                  <span>Explore Institute OS</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/register/institute"
                  className="text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Register Institute →
                </Link>
              </div>
            </SpotlightGlassCard>
          </AuroraReveal>
        </div>
      </section>

      {/* =====================================================================
          5. FINAL CONVERSION BANNER
         ===================================================================== */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
        <AuroraReveal>
          <div className="rounded-[32px] bg-gradient-to-r from-cyan-500/30 via-violet-500/30 to-purple-500/30 p-[1.5px]">
            <div className="rounded-[30.5px] bg-[#080D1C]/95 px-6 py-12 text-center backdrop-blur-2xl sm:px-12">
              <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                <span>Free Early Access • Installable Mobile &amp; Desktop PWA</span>
              </div>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                Ready to Upgrade Your Academic Workflow?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-slate-400 sm:text-base">
                Start your focused student workspace or launch your connected
                coaching command center in under 30 seconds.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
                <Link
                  href="/register?role=student"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_28px_rgba(139,92,246,0.5)] transition-all hover:brightness-110 sm:w-auto"
                >
                  <span>Start as Student</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/register/institute"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.05] px-6 py-3.5 text-sm font-semibold text-white transition-all hover:border-violet-400/50 sm:w-auto"
                >
                  <span>Register Your Institute</span>
                </Link>
              </div>
            </div>
          </div>
        </AuroraReveal>
      </section>
    </div>
  );
}