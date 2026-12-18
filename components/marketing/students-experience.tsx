"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Copy,
  Download,
  Flame,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { BlurReveal, STUDYOS_EASE } from "./motion-primitives";
import { StudyOsIcon } from "./studyos-icon";

type SlotType = "self" | "coaching" | "review";

interface ScheduleSlot {
  id: string;
  day: string;
  time: string;
  duration: string;
  title: string;
  subject: string;
  type: SlotType;
  note: string;
}

const WEEKLY_SLOTS: ScheduleSlot[] = [
  {
    id: "s1",
    day: "MON",
    time: "06:30 AM",
    duration: "90m",
    title: "Organic Recall",
    subject: "Chemistry",
    type: "self",
    note: "Private Study Vault session — visible only to you.",
  },
  {
    id: "s2",
    day: "MON",
    time: "05:00 PM",
    duration: "120m",
    title: "JEE Morning Batch",
    subject: "Physics",
    type: "coaching",
    note: "Synced via INST-94K2XP from Apex Science Academy.",
  },
  {
    id: "s3",
    day: "TUE",
    time: "07:00 AM",
    duration: "60m",
    title: "Definite Integrals",
    subject: "Maths",
    type: "self",
    note: "Strict Lockdown run — tab guard enabled.",
  },
  {
    id: "s4",
    day: "TUE",
    time: "08:30 PM",
    duration: "45m",
    title: "Error Log Check",
    subject: "Mixed",
    type: "review",
    note: "Private mistake-note review before sleep.",
  },
  {
    id: "s5",
    day: "WED",
    time: "04:30 PM",
    duration: "120m",
    title: "Physics DPP-04",
    subject: "Physics",
    type: "coaching",
    note: "Broadcasted batch assignment with push alert.",
  },
  {
    id: "s6",
    day: "THU",
    time: "06:45 AM",
    duration: "90m",
    title: "Vectors & 3D",
    subject: "Maths",
    type: "self",
    note: "Personal weekly target block.",
  },
  {
    id: "s7",
    day: "FRI",
    time: "05:00 PM",
    duration: "90m",
    title: "Thermodynamics",
    subject: "Chemistry",
    type: "coaching",
    note: "Auto-synced coaching timetable block.",
  },
  {
    id: "s8",
    day: "FRI",
    time: "09:15 PM",
    duration: "45m",
    title: "Formula Flashcards",
    subject: "Physics",
    type: "review",
    note: "Private active-recall deck inside Study Vault.",
  },
  {
    id: "s9",
    day: "SAT",
    time: "09:00 AM",
    duration: "180m",
    title: "Weekly Mock Test",
    subject: "Full Syllabus",
    type: "coaching",
    note: "Institute-scheduled test synced straight to your grid.",
  },
  {
    id: "s10",
    day: "SAT",
    time: "06:00 PM",
    duration: "60m",
    title: "Mock Deep Review",
    subject: "All Subjects",
    type: "review",
    note: "Tag weak chapters so readiness updates accurately.",
  },
];

const DAILY_STAGES = [
  {
    step: "01 · 12:00 AM",
    title: "Morning Auto-Reset",
    desc: "Recurring daily habits clear at midnight while unfinished one-time homework stays put.",
    icon: RefreshCw,
  },
  {
    step: "02 · 05:00 PM",
    title: "Coaching Sync Slot",
    desc: "Batch timings and DPPs arrive automatically from your institute Sync Key without manual typing.",
    icon: CalendarDays,
  },
  {
    step: "03 · 08:30 PM",
    title: "Deep Focus Lockdown",
    desc: "Launch a Strict Lockdown run. Tab-switch detection keeps distractions out until the block ends.",
    icon: Lock,
  },
  {
    step: "04 · 11:30 PM",
    title: "Nightly Streak & Vault",
    desc: "Flip five mistake-log flashcards, log clean study hours, and keep your consistency streak intact.",
    icon: Flame,
  },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function StudentsExperience() {
  /* ---------------- Weekly Timetable Filter ---------------- */
  const [filter, setFilter] = React.useState<"all" | SlotType>("all");
  const [selectedSlot, setSelectedSlot] = React.useState<ScheduleSlot>(
    WEEKLY_SLOTS[1],
  );

  const visibleSlots =
    filter === "all"
      ? WEEKLY_SLOTS
      : WEEKLY_SLOTS.filter((s) => s.type === filter);

  /* ---------------- Shareable Study Card Studio ---------------- */
  const [studentName, setStudentName] = React.useState("Aarav Verma");
  const [targetExam, setTargetExam] = React.useState("JEE Main 2027");
  const [focusHours, setFocusHours] = React.useState("6.5");
  const [streakDays, setStreakDays] = React.useState("18");
  const [mainSubject, setMainSubject] = React.useState("Physics · Electrostatics");
  const [copiedCard, setCopiedCard] = React.useState(false);

  const cleanName = studentName.trim().slice(0, 28) || "Student";
  const cleanTarget = targetExam.trim().slice(0, 28) || "Board & Entrance";
  const cleanHours = focusHours.trim().slice(0, 6) || "0";
  const cleanStreak = streakDays.trim().slice(0, 4) || "0";
  const cleanSubject = mainSubject.trim().slice(0, 32) || "Deep Work";

  const handleCopySummary = async () => {
    const text = `${cleanName} — ${cleanTarget}\n${cleanHours}h focused · ${cleanStreak}-day streak · ${cleanSubject}\nTracked with StudyOS`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    setCopiedCard(true);
    window.setTimeout(() => setCopiedCard(false), 1800);
  };

  const handleDownloadCard = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Base Obsidian Background
    ctx.fillStyle = "#050508";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle Royal Violet Radial Glow
    const glow = ctx.createRadialGradient(920, 140, 40, 920, 140, 560);
    glow.addColorStop(0, "rgba(139, 92, 246, 0.34)");
    glow.addColorStop(0.55, "rgba(76, 29, 149, 0.12)");
    glow.addColorStop(1, "rgba(5, 5, 8, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle Ice Cyan Bottom Glow
    const cyanGlow = ctx.createRadialGradient(180, 610, 20, 180, 610, 380);
    cyanGlow.addColorStop(0, "rgba(103, 232, 249, 0.14)");
    cyanGlow.addColorStop(1, "rgba(5, 5, 8, 0)");
    ctx.fillStyle = cyanGlow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Crisp Hairline Outer Frame
    drawRoundedRect(ctx, 36, 36, 1128, 603, 30);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header Wordmark
    ctx.fillStyle = "#A1A1AA";
    ctx.font = "500 18px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("STUDYOS  ·  DAILY FOCUS LOG", 92, 116);

    ctx.fillStyle = "#67E8F9";
    ctx.font = "600 18px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(cleanTarget.toUpperCase(), 92, 152);

    // Main Student Name
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 68px Georgia, serif";
    ctx.fillText(cleanName, 92, 250);

    // Focus Subject Subtitle
    ctx.fillStyle = "#C4B5FD";
    ctx.font = "italic 34px Georgia, serif";
    ctx.fillText(cleanSubject, 92, 304);

    // Divider Line
    ctx.beginPath();
    ctx.moveTo(92, 362);
    ctx.lineTo(1108, 362);
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Metrics Row
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 84px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(`${cleanHours}h`, 92, 474);
    ctx.fillStyle = "#A1A1AA";
    ctx.font = "500 18px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("FOCUSED TODAY", 92, 512);

    ctx.fillStyle = "#DDD6FE";
    ctx.font = "600 84px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(`${cleanStreak}d`, 420, 474);
    ctx.fillStyle = "#A1A1AA";
    ctx.font = "500 18px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("CONSISTENCY STREAK", 420, 512);

    // Footer Signature
    ctx.fillStyle = "#71717A";
    ctx.font = "500 16px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("Every student has goals. Few have a System.", 92, 594);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 22px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("StudyOS", 1012, 594);

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `studyos-focus-${cleanName.toLowerCase().replace(/\s+/g, "-")}.png`;
    a.click();
  };

  return (
    <div className="relative bg-[#050508] text-zinc-100">
      {/* =====================================================================
          1. LIVING NIGHT WINDOW HERO (Clears fixed glass navbar cleanly)
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 pt-24 sm:px-6 sm:pt-28 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: STUDYOS_EASE }}
          className="relative min-h-[440px] overflow-hidden rounded-[32px] border border-white/[0.1] sm:min-h-[520px]"
        >
          <img
            src="/marketing/student-night-window.webp"
            alt="Quiet midnight study desk beside a rainy window"
            loading="eager"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-right"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#050508]/95 via-[#050508]/75 to-[#050508]/20"
          />

          <div className="relative z-10 flex min-h-[440px] flex-col justify-center px-7 py-14 sm:min-h-[520px] sm:px-14">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.24em] text-violet-200/85">
              <Sun className="h-3.5 w-3.5 text-cyan-300" />
              <span>For Students · Personal OS</span>
            </p>

            <h1 className="font-editorial mt-4 max-w-xl text-[clamp(2.6rem,6vw,4.6rem)] leading-[1.03] text-white">
              Quiet the noise. Build daily{" "}
              <em className="italic text-violet-200">momentum.</em>
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-300 sm:text-base">
              Your self-study hours, midnight routines, Study Vault flashcards,
              and coaching timetable—kept calm inside one distraction-free
              workspace.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register?role=student"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200"
              >
                <span>Start as Student — Free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/features"
                className="inline-flex items-center justify-center rounded-full border border-white/20 bg-black/35 px-6 py-3 text-sm font-medium text-white backdrop-blur-md transition-colors hover:border-white/40 hover:bg-black/55"
              >
                Try interactive demos
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      {/* =====================================================================
          2. 4-STAGE DAILY TIMELINE (Hairline Rhythm)
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal className="mb-10 max-w-xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
            Daily Cadence
          </p>
          <h2 className="font-editorial mt-2 text-[clamp(2rem,4.4vw,3.3rem)] leading-[1.06] text-white">
            One quiet loop, every{" "}
            <em className="italic text-violet-200">24 hours.</em>
          </h2>
        </BlurReveal>

        <BlurReveal>
          <div className="grid divide-y divide-white/[0.08] border-y border-white/[0.08] md:grid-cols-4 md:divide-x md:divide-y-0">
            {DAILY_STAGES.map((item) => {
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
          3. UNIFIED WEEKLY TIMETABLE VISUAL
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
                Unified Schedule
              </p>
              <h2 className="font-editorial mt-2 text-[clamp(2rem,4.4vw,3.3rem)] leading-[1.06] text-white">
                Self-study and coaching,{" "}
                <em className="italic text-violet-200">zero clash.</em>
              </h2>
            </div>

            {/* Filter Switcher */}
            <div className="inline-flex w-fit rounded-full border border-white/[0.1] bg-[#0B0B11] p-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "self", label: "Self-Study" },
                  { id: "coaching", label: "Coaching" },
                  { id: "review", label: "Review" },
                ] as { id: "all" | SlotType; label: string }[]
              ).map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "text-[#09090B]"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="timetable-filter-pill"
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 30,
                        }}
                        className="absolute inset-0 rounded-full bg-white"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-8 overflow-hidden rounded-[26px] border border-white/[0.09] bg-[#08080D] p-5 sm:p-7">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {visibleSlots.map((slot) => {
                const isSelected = selectedSlot.id === slot.id;
                const style =
                  slot.type === "coaching"
                    ? "border-violet-400/35 bg-violet-500/12 text-violet-100"
                    : slot.type === "self"
                      ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-100"
                      : "border-white/[0.12] bg-white/[0.04] text-zinc-200";
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${style} ${
                      isSelected
                        ? "ring-2 ring-white/70"
                        : "opacity-85 hover:opacity-100"
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] opacity-80">
                      <span>{slot.day}</span>
                      <span>{slot.duration}</span>
                    </div>
                    <p className="mt-2.5 text-sm font-semibold text-white">
                      {slot.title}
                    </p>
                    <p className="mt-1 font-mono text-[11px] opacity-75">
                      {slot.time} · {slot.subject}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Slot Inspector Bar */}
            <div className="mt-5 flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#050508] px-5 py-3.5 text-xs sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-4 w-4 shrink-0 text-violet-300" />
                <span className="font-medium text-white">
                  {selectedSlot.title}
                </span>
                <span className="hidden text-zinc-500 sm:inline">·</span>
                <span className="text-zinc-400">{selectedSlot.note}</span>
              </div>
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-cyan-300">
                {selectedSlot.type === "coaching"
                  ? "Batch Synced"
                  : "Private Slot"}
              </span>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          4. SHAREABLE STUDY CARD STUDIO
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="grid gap-10 rounded-[32px] border border-white/[0.09] bg-[#08080D] p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
            {/* Left Minimalist Form */}
            <div className="lg:col-span-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-violet-300/90">
                Shareable Study Card
              </p>
              <h2 className="font-editorial mt-2 text-3xl leading-[1.08] text-white sm:text-4xl">
                Show the work, skip the{" "}
                <em className="italic text-violet-200">noise.</em>
              </h2>
              <p className="mt-2.5 text-sm text-zinc-400">
                Preview your nightly summary card and export a crisp PNG right
                from your browser.
              </p>

              <div className="mt-6 space-y-5">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    maxLength={28}
                    className="mt-1.5 w-full border-b border-white/15 bg-transparent pb-2 text-sm text-white outline-none transition-colors focus:border-violet-300"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                    Target Exam / Class
                  </label>
                  <input
                    type="text"
                    value={targetExam}
                    onChange={(e) => setTargetExam(e.target.value)}
                    maxLength={28}
                    className="mt-1.5 w-full border-b border-white/15 bg-transparent pb-2 text-sm text-white outline-none transition-colors focus:border-violet-300"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                      Focus Hours
                    </label>
                    <input
                      type="text"
                      value={focusHours}
                      onChange={(e) => setFocusHours(e.target.value)}
                      maxLength={6}
                      className="mt-1.5 w-full border-b border-white/15 bg-transparent pb-2 font-mono text-sm text-white outline-none transition-colors focus:border-cyan-300"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                      Streak (Days)
                    </label>
                    <input
                      type="text"
                      value={streakDays}
                      onChange={(e) => setStreakDays(e.target.value)}
                      maxLength={4}
                      className="mt-1.5 w-full border-b border-white/15 bg-transparent pb-2 font-mono text-sm text-white outline-none transition-colors focus:border-violet-300"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                    Top Subject Block
                  </label>
                  <input
                    type="text"
                    value={mainSubject}
                    onChange={(e) => setMainSubject(e.target.value)}
                    maxLength={32}
                    className="mt-1.5 w-full border-b border-white/15 bg-transparent pb-2 text-sm text-white outline-none transition-colors focus:border-violet-300"
                  />
                </div>
              </div>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleDownloadCard}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-200 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PNG</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] px-4 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
                >
                  {copiedCard ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-cyan-300" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy text</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Live Card Preview */}
            <div className="lg:col-span-7">
              <div className="relative overflow-hidden rounded-[26px] border border-white/[0.14] bg-[#050508] p-7 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.9)] sm:p-9">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-violet-600/25 blur-[90px]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-cyan-400/15 blur-[80px]"
                />

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-400">
                        Daily Focus Log
                      </p>
                      <p className="mt-1 font-mono text-xs text-cyan-300">
                        {cleanTarget}
                      </p>
                    </div>
                    <StudyOsIcon className="h-10 w-10" />
                  </div>

                  <p className="font-editorial mt-8 text-4xl leading-none text-white sm:text-5xl">
                    {cleanName}
                  </p>
                  <p className="font-editorial mt-2 text-xl italic text-violet-200 sm:text-2xl">
                    {cleanSubject}
                  </p>

                  <div className="mt-8 grid grid-cols-2 gap-6 border-t border-white/[0.1] pt-6">
                    <div>
                      <p className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                        {cleanHours}
                        <span className="text-2xl text-cyan-300">h</span>
                      </p>
                      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                        Focused Today
                      </p>
                    </div>
                    <div>
                      <p className="text-4xl font-semibold tracking-tight text-violet-200 sm:text-5xl">
                        {cleanStreak}
                        <span className="text-2xl text-zinc-400">d</span>
                      </p>
                      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
                        Consistency Streak
                      </p>
                    </div>
                  </div>

                  <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-4 text-[11px] text-zinc-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="h-3 w-3 text-violet-300" />
                      Every student has goals. Few have a System.
                    </span>
                    <span className="font-semibold text-white">StudyOS</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </BlurReveal>
      </section>

      {/* =====================================================================
          5. PRIVACY NOTE & FINAL CTA
         ===================================================================== */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6 lg:px-8">
        <BlurReveal>
          <div className="flex flex-col justify-between gap-6 border-t border-white/[0.1] pt-12 md:flex-row md:items-center">
            <div className="max-w-lg">
              <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>RLS Privacy Boundary</span>
              </p>
              <h3 className="font-editorial mt-2 text-3xl text-white sm:text-4xl">
                Connected to coaching.{" "}
                <em className="italic text-violet-200">Still yours.</em>
              </h3>
              <p className="mt-2 text-sm text-zinc-400">
                Personal notes, private Study Vault flashcards, and self-study
                targets remain hidden from institute accounts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/ecosystem"
                className="rounded-full border border-white/[0.14] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/30"
              >
                Inspect Privacy Wall
              </Link>
              <Link
                href="/register?role=student"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#09090B] transition-colors hover:bg-zinc-200"
              >
                <span>Create Student Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </BlurReveal>
      </section>
    </div>
  );
}