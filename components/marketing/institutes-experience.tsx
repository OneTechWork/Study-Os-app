"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  Check,
  Copy,
  Send,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { BlurReveal, STUDYOS_EASE } from "./motion-primitives";
import { StudyOsIcon } from "./studyos-icon";

const ONBOARDING_STEPS = [
  {
    step: "STEP 01",
    title: "Create Institute",
    desc: "Set up your coaching profile, subjects, and initial batches in under a minute.",
    icon: Building2,
  },
  {
    step: "STEP 02",
    title: "Share INST-94K2XP",
    desc: "Hand out one 6-character Sync Key on WhatsApp or your classroom board.",
    icon: Copy,
  },
  {
    step: "STEP 03",
    title: "Auto-Sync Batches",
    desc: "Multi-day class timings, DPPs, and mock schedules land directly in student grids.",
    icon: CalendarDays,
  },
  {
    step: "STEP 04",
    title: "Monitor Cohort",
    desc: "Track momentum, DPP completion, and silent drop-offs from one clean view.",
    icon: Users,
  },
];

interface DiagnosticProfile {
  id: "topper" | "risk" | "sprinter";
  label: string;
  name: string;
  batch: string;
  momentum: number;
  focusDepth: string;
  dppRate: string;
  statusLabel: string;
  statusTone: string;
  note: string;
  scores: { label: string; value: number }[];
  grid: number[]; // 28 days: 0 = missed, 1 = light, 2 = strong
}

const DIAGNOSTIC_PROFILES: DiagnosticProfile[] = [
  {
    id: "topper",
    label: "Consistent Topper",
    name: "Ananya Kulkarni",
    batch: "JEE Morning · Batch A",
    momentum: 94,
    focusDepth: "5.8 hrs / day",
    dppRate: "96% on time",
    statusLabel: "Steady Growth",
    statusTone: "border-cyan-400/35 bg-cyan-400/10 text-cyan-200",
    note: "Zero missed mock reviews in 4 weeks. Ready for advanced PYQ sets.",
    scores: [
      { label: "W1", value: 78 },
      { label: "W2", value: 82 },
      { label: "W3", value: 86 },
      { label: "W4", value: 89 },
      { label: "W5", value: 92 },
    ],
    grid: [
      2, 2, 1, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2,
      2, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2,
    ],
  },
  {
    id: "risk",
    label: "Silent Drop-Off Risk",
    name: "Rohan Sharma",
    batch: "NEET Evening · Batch B",
    momentum: 42,
    focusDepth: "1.4 hrs / day",
    dppRate: "38% on time",
    statusLabel: "Attention Needed",
    statusTone: "border-amber-400/35 bg-amber-400/10 text-amber-200",
    note: "Logged hours dipped over the last 9 days without missing class attendance. Good time for a 1-on-1 check-in.",
    scores: [
      { label: "W1", value: 72 },
      { label: "W2", value: 66 },
      { label: "W3", value: 58 },
      { label: "W4", value: 49 },
      { label: "W5", value: 44 },
    ],
    grid: [
      2, 2, 1, 2, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1,
      0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0,
    ],
  },
  {
    id: "sprinter",
    label: "Exam Sprinter",
    name: "Kabir Mehta",
    batch: "Class 12 Boards · Batch C",
    momentum: 76,
    focusDepth: "4.6 hrs / day",
    dppRate: "81% on time",
    statusLabel: "High Burst Pace",
    statusTone: "border-violet-400/35 bg-violet-500/15 text-violet-200",
    note: "Strong weekend study spikes before Sunday mocks. Suggest lighter weekday revision targets for consistency.",
    scores: [
      { label: "W1", value: 54 },
      { label: "W2", value: 71 },
      { label: "W3", value: 62 },
      { label: "W4", value: 84 },
      { label: "W5", value: 79 },
    ],
    grid: [
      0, 0, 1, 0, 1, 2, 2, 0, 1, 0, 1, 2, 2, 2,
      0, 0, 1, 1, 1, 2, 2, 0, 1, 1, 0, 2, 2, 2,
    ],
  },
];

type AudienceKey = "all" | "batch" | "selected";

const AUDIENCE_OPTIONS: {
  id: AudienceKey;
  label: string;
  count: string;
  tag: string;
}[] = [
  { id: "all", label: "All Students", count: "128 devices", tag: "ALL BATCHES" },
  {
    id: "batch",
    label: "Specific Batch",
    count: "42 devices",
    tag: "JEE MORNING",
  },
  {
    id: "selected",
    label: "Selected Students",
    count: "03 flagged",
    tag: "AT-RISK GROUP",
  },
];

export function InstitutesExperience() {
  const [copiedKey, setCopiedKey] = React.useState(false);
  const [profileId, setProfileId] = React.useState<DiagnosticProfile["id"]>(
    "topper",
  );

  // Targeted Push Broadcast Demo
  const [audience, setAudience] = React.useState<AudienceKey>("batch");
  const [broadcastText, setBroadcastText] = React.useState(
    "Rotational Motion DPP-04 uploaded — submit by 9:00 PM tonight.",
  );
  const [sentPulse, setSentPulse] = React.useState(false);

  const profile =
    DIAGNOSTIC_PROFILES.find((p) => p.id === profileId) ??
    DIAGNOSTIC_PROFILES[0];
  const audienceMeta =
    AUDIENCE_OPTIONS.find((a) => a.id === audience) ?? AUDIENCE_OPTIONS[1];

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - profile.momentum / 100);

  const handleCopyKey = async () => {
    try {
      await navigator.clipboard.writeText("INST-94K2XP");
    } catch {
      // ignore clipboard restrictions
    }
    setCopiedKey(true);
    window.setTimeout(() => setCopiedKey(false), 1800);
  };

  const handleSendDemo = () => {
    setSentPulse(true);
    window.setTimeout(() => setSentPulse(false), 2600);
  };

  return (
    <div className="relative bg-[#050508] text-zinc-100">
      {/* =====================================================================
          1. HERO HEADER (Clears fixed glass navbar)
         ===================================================================== */}
      <section className="relative overflow-hidden px-4 pb-20 pt-32 sm:px-6 sm:pb-24 sm:pt-36 lg:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-0 h-[440px] w-[820px] -translate-x-1/2 rounded-full bg-violet-700/[0.16] blur-[130px]" />
          <div className="bg-halftone-violet absolute inset-0 opacity-75" />
        </div>

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: STUDYOS_EASE }}
            className="font-mono text-[11px] uppercase tracking-[0.26em] text-violet-200/85"
          >
            For Teachers &amp; Coaching Institutes
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.7, delay: 0.08, ease: STUDYOS_EASE }}
            className="font-editorial mt-4 text-[clamp(2.6rem,6.5vw,5rem)] leading-[1.03] tracking-[-0.02em] text-white"
          >
            Turn scattered batches into one living{" "}
            <em className="italic text-violet-200">system.</em>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16, ease: STUDYOS_EASE }}
            className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base"
          >
            Stop chasing homework screenshots across ten WhatsApp groups.
            Onboard batches with one Sync Key, push updates directly to student
            workspaces, and spot quiet drop-offs early.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.24, ease: STUDYOS_EASE }}
            className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <Link
              href="/register/institute"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200 sm:w-auto"
            >
              <span>Register Your Institute</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={handleCopyKey}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.04] px-6 py-3 font-mono text-xs text-violet-200 backdrop-blur-md transition-colors hover:border-white/30 hover:bg-white/[0.08] cursor-pointer sm:w-auto"
            >
              {copiedKey ? (
                <>
                  <Check className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Sample Key Copied</span>
                </>
              ) : (
                <>
                  <span>Sample Key: INST-94K2XP</span>
                  <Copy className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          2. 4 LINEAR ONBOARDING STEPS (Capish STEP 01–04 Rhythm)
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal className="mb-10 max-w-xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
            Batch Onboarding
          </p>
          <h2 className="font-editorial mt-2 text-[clamp(2rem,4.4vw,3.3rem)] leading-[1.06] text-white">
            Live across your batch in{" "}
            <em className="italic text-violet-200">four steps.</em>
          </h2>
        </BlurReveal>

        <BlurReveal>
          <div className="grid divide-y divide-white/[0.08] border-y border-white/[0.08] md:grid-cols-4 md:divide-x md:divide-y-0">
            {ONBOARDING_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="px-2 py-8 md:px-6 md:py-10">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-violet-300">
                      {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-zinc-500" />
                  </div>
                  <h3 className="mt-5 text-lg font-medium text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          3. 360° STUDENT DIAGNOSTIC X-RAY
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="overflow-hidden border border-white/[0.1] bg-[#08080D]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#050508] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 sm:px-7">
              <span>360° Diagnostic X-Ray</span>
              <span>Sample Student Profiles (Demo Data)</span>
            </div>

            <div className="p-6 sm:p-9">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                <div>
                  <h2 className="font-editorial text-3xl leading-[1.08] text-white sm:text-4xl">
                    Spot who needs help before{" "}
                    <em className="italic text-violet-200">exam week.</em>
                  </h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    Switch between three sample profiles to preview momentum,
                    consistency, and weekly test trends.
                  </p>
                </div>

                {/* Profile Switcher */}
                <div className="inline-flex w-fit flex-wrap rounded-full border border-white/[0.1] bg-[#050508] p-1">
                  {DIAGNOSTIC_PROFILES.map((p) => {
                    const active = p.id === profileId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setProfileId(p.id)}
                        className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? "text-[#09090B]"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="diagnostic-profile-pill"
                            transition={{
                              type: "spring",
                              stiffness: 380,
                              damping: 30,
                            }}
                            className="absolute inset-0 rounded-full bg-white"
                          />
                        )}
                        <span className="relative z-10">{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={profile.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: STUDYOS_EASE }}
                  className="mt-8 grid gap-5 lg:grid-cols-12"
                >
                  {/* Left: Student Identity + Momentum Arc */}
                  <div className="flex flex-col justify-between rounded-[24px] border border-white/[0.08] bg-[#050508] p-6 lg:col-span-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-lg font-semibold text-white">
                          {profile.name}
                        </p>
                        <p className="font-mono text-[11px] text-zinc-500">
                          {profile.batch}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] ${profile.statusTone}`}
                      >
                        {profile.id === "risk" && (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {profile.statusLabel}
                      </span>
                    </div>

                    <div className="my-7 flex items-center gap-6">
                      <div className="relative h-28 w-28 shrink-0">
                        <svg
                          viewBox="0 0 110 110"
                          className="h-full w-full -rotate-90"
                        >
                          <circle
                            cx="55"
                            cy="55"
                            r={radius}
                            fill="none"
                            stroke="rgba(255,255,255,0.08)"
                            strokeWidth="8"
                          />
                          <motion.circle
                            cx="55"
                            cy="55"
                            r={radius}
                            fill="none"
                            stroke={
                              profile.id === "risk"
                                ? "#FBBF24"
                                : profile.id === "sprinter"
                                  ? "#A78BFA"
                                  : "#67E8F9"
                            }
                            strokeWidth="8"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            animate={{ strokeDashoffset: dashOffset }}
                            transition={{ duration: 0.45, ease: STUDYOS_EASE }}
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="font-mono text-2xl font-bold text-white">
                            {profile.momentum}
                          </span>
                          <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                            Score
                          </span>
                        </div>
                      </div>

                      <div className="space-y-3 text-sm">
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                            Focus Depth
                          </p>
                          <p className="mt-0.5 font-medium text-white">
                            {profile.focusDepth}
                          </p>
                        </div>
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                            DPP Submissions
                          </p>
                          <p className="mt-0.5 font-medium text-zinc-200">
                            {profile.dppRate}
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className="border-t border-white/[0.08] pt-4 text-xs leading-relaxed text-zinc-400">
                      {profile.note}
                    </p>
                  </div>

                  {/* Right: Consistency Heatmap + Test Trajectory */}
                  <div className="grid gap-5 lg:col-span-7">
                    <div className="rounded-[24px] border border-white/[0.08] bg-[#050508] p-6">
                      <div className="flex items-center justify-between">
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                          28-Day Consistency Grid
                        </p>
                        <span className="font-mono text-[10px] text-zinc-400">
                          Shared Progress Only
                        </span>
                      </div>
                      <div className="mt-5 grid grid-cols-7 gap-2 sm:grid-cols-14">
                        {profile.grid.map((cell, i) => (
                          <span
                            key={i}
                            className={`aspect-square rounded-[5px] ${
                              cell === 2
                                ? profile.id === "risk"
                                  ? "bg-amber-300/80"
                                  : "bg-cyan-300/85"
                                : cell === 1
                                  ? "bg-violet-400/55"
                                  : "bg-white/[0.07]"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="rounded-[24px] border border-white/[0.08] bg-[#050508] p-6">
                      <div className="flex items-center justify-between">
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                          Weekly Mock Trajectory
                        </p>
                        <TrendingUp className="h-4 w-4 text-violet-300" />
                      </div>
                      <div className="mt-5 grid h-32 grid-cols-5 items-end gap-3">
                        {profile.scores.map((pt) => (
                          <div
                            key={pt.label}
                            className="flex h-full flex-col items-center justify-end gap-2"
                          >
                            <span className="font-mono text-[10px] text-zinc-300">
                              {pt.value}%
                            </span>
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: `${pt.value}%` }}
                              transition={{ duration: 0.4, ease: STUDYOS_EASE }}
                              className={`w-full max-w-[44px] rounded-t-lg ${
                                profile.id === "risk"
                                  ? "bg-gradient-to-t from-amber-500/30 to-amber-300/85"
                                  : "bg-gradient-to-t from-violet-500/35 to-cyan-300/80"
                              }`}
                            />
                            <span className="font-mono text-[10px] text-zinc-500">
                              {pt.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          4. TARGETED PUSH BROADCAST DEMO
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="grid gap-10 rounded-[32px] border border-white/[0.09] bg-[#08080D] p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet-300/90">
                Targeted Broadcast
              </p>
              <h2 className="font-editorial mt-2 text-3xl leading-[1.08] text-white sm:text-4xl">
                Send once. Land on the{" "}
                <em className="italic text-violet-200">lock screen.</em>
              </h2>
              <p className="mt-2.5 text-sm text-zinc-400">
                Choose the exact cohort slice and preview how the alert arrives
                without hijacking an active student focus timer.
              </p>

              {/* Audience Switcher */}
              <div className="mt-6 flex flex-wrap gap-2">
                {AUDIENCE_OPTIONS.map((opt) => {
                  const active = opt.id === audience;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAudience(opt.id)}
                      className={`rounded-full border px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-white bg-white text-[#09090B]"
                          : "border-white/[0.12] bg-[#050508] text-zinc-300 hover:border-white/30"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6">
                <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                  Broadcast Message
                </label>
                <textarea
                  rows={2}
                  maxLength={120}
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  className="mt-2 w-full resize-none border-b border-white/15 bg-transparent pb-2 text-sm text-white outline-none transition-colors focus:border-violet-300"
                />
              </div>

              <button
                type="button"
                onClick={handleSendDemo}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-200 cursor-pointer"
              >
                {sentPulse ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Preview delivered to {audienceMeta.count}</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>Preview Push Alert</span>
                  </>
                )}
              </button>
            </div>

            {/* Right Lock-Screen Notification Mockup */}
            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-[28px] border border-white/[0.12] bg-[#050508] p-6 sm:p-8">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-violet-600/20 blur-[70px]"
                />
                <div className="relative z-10">
                  <div className="text-center">
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-500">
                      Lock-Screen Preview · {audienceMeta.tag}
                    </p>
                    <p className="mt-2 font-mono text-4xl font-light tracking-tight text-white">
                      05:00
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      Target: {audienceMeta.count}
                    </p>
                  </div>

                  <motion.div
                    key={`${sentPulse}-${audience}`}
                    initial={sentPulse ? { y: -12, opacity: 0.4 } : false}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.3, ease: STUDYOS_EASE }}
                    className={`mt-7 rounded-2xl border p-4 backdrop-blur-xl ${
                      sentPulse
                        ? "border-cyan-400/40 bg-white/[0.08]"
                        : "border-white/[0.12] bg-white/[0.05]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <StudyOsIcon className="mt-0.5 h-9 w-9" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                            <Bell className="h-3 w-3 text-violet-300" />
                            Apex Science Academy
                          </span>
                          <span className="font-mono text-[10px] text-cyan-300">
                            {sentPulse ? "JUST NOW" : "PREVIEW"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                          {broadcastText.trim() ||
                            "Write a short update for your batch."}
                        </p>
                      </div>
                    </div>
                  </motion.div>

                  <p className="mt-5 text-center font-mono text-[10px] text-zinc-500">
                    Tab-safe delivery — active lockdown timers remain running
                  </p>
                </div>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          5. FINAL BRIDGE CTA
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="flex flex-col justify-between gap-6 border-t border-white/[0.1] pt-12 md:flex-row md:items-center">
            <div className="max-w-lg">
              <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-violet-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Early Access · ₹0</span>
              </p>
              <h3 className="font-editorial mt-2 text-3xl text-white sm:text-4xl">
                Respect student privacy. Run tighter{" "}
                <em className="italic text-violet-200">batches.</em>
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/ecosystem"
                className="rounded-full border border-white/[0.14] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/30"
              >
                Inspect Privacy Wall
              </Link>
              <Link
                href="/register/institute"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200"
              >
                <span>Register Institute</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </BlurReveal>
      </section>
    </div>
  );
}