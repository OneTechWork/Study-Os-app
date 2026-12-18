"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Lock,
  Sparkles,
} from "lucide-react";
import { STUDYOS_EASE } from "./motion-primitives";

interface ShowcaseScreen {
  id: string;
  label: string;
  caption: string;
}

const SCREENS: ShowcaseScreen[] = [
  {
    id: "lockdown",
    label: "Lockdown",
    caption:
      "Strict focus mode catches tab switches and splits midnight logs automatically.",
  },
  {
    id: "timetable",
    label: "Timetable",
    caption:
      "Personal self-study blocks and synced coaching slots sit cleanly on one grid.",
  },
  {
    id: "readiness",
    label: "Readiness",
    caption:
      "Chapter completion rolls straight into your live exam readiness index.",
  },
  {
    id: "institute",
    label: "Institute OS",
    caption:
      "Push homework, batch updates, and alerts to connected students via one Sync Key.",
  },
];

const CYCLE_MS = 5200;

export function DeskShowcase() {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [seconds, setSeconds] = React.useState(44 * 60 + 52);

  React.useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SCREENS.length);
    }, CYCLE_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setSeconds((s) => (s > 0 ? s - 1 : 45 * 60));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const timerText = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(
    seconds % 60,
  ).padStart(2, "0")}`;

  const current = SCREENS[activeIndex];

  const renderScreenUI = () => {
    switch (current.id) {
      case "lockdown":
        return (
          <div className="flex h-full flex-col justify-between bg-[#07070D] p-3 text-white sm:p-4">
            <div className="flex items-center justify-between text-[9px] text-zinc-400 sm:text-[10px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-cyan-400/10 px-2 py-0.5 font-mono text-cyan-300 ring-1 ring-cyan-400/25">
                <Lock className="h-2.5 w-2.5" />
                LOCKDOWN ON
              </span>
              <span className="font-mono">PHYSICS · CH-01</span>
            </div>

            <div className="my-auto text-center">
              <p className="font-mono text-[clamp(1.6rem,4vw,3.1rem)] font-bold tracking-tight text-white">
                {timerText}
              </p>
              <p className="mt-1 text-[10px] text-zinc-400 sm:text-[11px]">
                Electrostatics — Deep Work Block
              </p>
              <div className="mx-auto mt-3 h-1 w-2/3 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-violet-400 to-cyan-300" />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.08] pt-2 text-[9px] text-zinc-500 sm:text-[10px]">
              <span>Tab guard active</span>
              <span className="font-mono text-zinc-300">Streak · 18d</span>
            </div>
          </div>
        );

      case "timetable":
        return (
          <div className="flex h-full flex-col justify-between bg-[#07070D] p-3 text-white sm:p-4">
            <div className="flex items-center justify-between text-[9px] sm:text-[10px]">
              <span className="inline-flex items-center gap-1 font-medium text-zinc-200">
                <CalendarDays className="h-3 w-3 text-violet-300" />
                Weekly Grid
              </span>
              <span className="font-mono text-zinc-500">SYNCED</span>
            </div>

            <div className="my-auto grid grid-cols-3 gap-1.5 sm:gap-2">
              {[
                {
                  day: "MON",
                  title: "Self: Organic",
                  time: "06:30",
                  accent: "bg-cyan-400/15 border-cyan-400/25 text-cyan-200",
                },
                {
                  day: "MON",
                  title: "JEE Batch",
                  time: "17:00",
                  accent:
                    "bg-violet-500/20 border-violet-400/30 text-violet-200",
                },
                {
                  day: "TUE",
                  title: "Mock Review",
                  time: "08:00",
                  accent: "bg-white/[0.06] border-white/10 text-zinc-200",
                },
                {
                  day: "WED",
                  title: "Physics DPP",
                  time: "16:30",
                  accent:
                    "bg-violet-500/20 border-violet-400/30 text-violet-200",
                },
                {
                  day: "THU",
                  title: "Calculus",
                  time: "07:00",
                  accent: "bg-cyan-400/15 border-cyan-400/25 text-cyan-200",
                },
                {
                  day: "FRI",
                  title: "Error Log",
                  time: "21:00",
                  accent: "bg-white/[0.06] border-white/10 text-zinc-200",
                },
              ].map((slot) => (
                <div
                  key={`${slot.day}-${slot.title}`}
                  className={`rounded-lg border p-1.5 sm:p-2 ${slot.accent}`}
                >
                  <div className="flex items-center justify-between font-mono text-[7px] opacity-80 sm:text-[8px]">
                    <span>{slot.day}</span>
                    <span>{slot.time}</span>
                  </div>
                  <p className="mt-1 truncate text-[8px] font-semibold sm:text-[10px]">
                    {slot.title}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-[8px] text-zinc-500 sm:text-[10px]">
              <span>Violet = Institute Batch</span>
              <span>Cyan = Self-Study</span>
            </div>
          </div>
        );

      case "readiness":
        return (
          <div className="flex h-full flex-col justify-between bg-[#07070D] p-3 text-white sm:p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-[8px] uppercase tracking-widest text-zinc-500 sm:text-[9px]">
                  Exam Readiness
                </p>
                <p className="mt-0.5 text-xs font-semibold sm:text-sm">
                  JEE Main · Physics
                </p>
              </div>
              <span className="font-mono text-lg font-bold text-violet-300 sm:text-2xl">
                92%
              </span>
            </div>

            <div className="my-auto space-y-2">
              {[
                { name: "Electrostatics", pct: 100 },
                { name: "Current Electricity", pct: 95 },
                { name: "Magnetism", pct: 88 },
                { name: "EMI & AC", pct: 74 },
              ].map((ch) => (
                <div key={ch.name} className="space-y-1">
                  <div className="flex items-center justify-between text-[9px] sm:text-[10px]">
                    <span className="inline-flex items-center gap-1 text-zinc-300">
                      <CheckCircle2 className="h-2.5 w-2.5 text-cyan-300" />
                      {ch.name}
                    </span>
                    <span className="font-mono text-zinc-400">{ch.pct}%</span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-400 to-cyan-300"
                      style={{ width: `${ch.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="text-[9px] text-zinc-500 sm:text-[10px]">
              Synced automatically with Sunday mock tracker
            </div>
          </div>
        );

      default:
        return (
          <div className="flex h-full flex-col justify-between bg-[#07070D] p-3 text-white sm:p-4">
            <div className="flex items-center justify-between text-[9px] sm:text-[10px]">
              <span className="inline-flex items-center gap-1 font-medium text-violet-200">
                <Building2 className="h-3 w-3 text-violet-300" />
                Apex Command Center
              </span>
              <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[8px] text-violet-200 sm:text-[9px]">
                INST-94K2XP
              </span>
            </div>

            <div className="my-auto grid grid-cols-3 gap-1.5 sm:gap-2">
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2">
                <p className="font-mono text-[7px] text-zinc-500 sm:text-[8px]">
                  STUDENTS
                </p>
                <p className="mt-1 font-mono text-sm font-bold sm:text-lg">
                  128
                </p>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2">
                <p className="font-mono text-[7px] text-zinc-500 sm:text-[8px]">
                  DPP DONE
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-cyan-300 sm:text-lg">
                  89%
                </p>
              </div>
              <div className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-2">
                <p className="font-mono text-[7px] text-zinc-500 sm:text-[8px]">
                  ALERTS
                </p>
                <p className="mt-1 font-mono text-sm font-bold text-violet-300 sm:text-lg">
                  03
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-[9px] sm:text-[10px]">
              <span className="inline-flex items-center gap-1 text-zinc-300">
                <Sparkles className="h-2.5 w-2.5 text-violet-300" />
                Push: Rotational Motion DPP
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono text-cyan-300">
                <Check className="h-2.5 w-2.5" />
                Sent
              </span>
            </div>
          </div>
        );
    }
  };

  return (
    <div
      className="relative mx-auto max-w-5xl"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* NotchNook-style tilted TRY IT corner sticker */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-3.5 right-4 z-20 inline-flex rotate-6 items-center gap-1 rounded-full bg-white px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#09090B] shadow-lg sm:right-8"
      >
        <Check className="h-3 w-3 stroke-[3]" />
        <span>Try It</span>
      </div>

      {/* Desk Photo + Calibrated Laptop Screen Overlay */}
      <div className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#050508]">
        <img
          src="/marketing/study-desk-frame.webp"
          alt="StudyOS running inside a dark minimalist study desk setup"
          loading="lazy"
          decoding="async"
          className="block h-auto w-full object-cover"
        />

        {/* Desktop / Tablet: calibrated overlay inside laptop matte screen */}
        <div className="pointer-events-auto absolute left-[27.3%] top-[23%] hidden h-[49%] w-[45.4%] overflow-hidden rounded-[4px] sm:block">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: STUDYOS_EASE }}
              className="h-full w-full"
            >
              {renderScreenUI()}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Mobile preview right below photo */}
        <div className="border-t border-white/[0.08] bg-[#07070D] sm:hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="h-48 w-full"
            >
              {renderScreenUI()}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Horizontal segmented progress controls */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {SCREENS.map((screen, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              key={screen.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className="group text-left cursor-pointer"
            >
              <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/[0.12]">
                {isActive ? (
                  paused ? (
                    <div className="h-full w-full bg-white" />
                  ) : (
                    <motion.div
                      key={activeIndex}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{
                        duration: CYCLE_MS / 1000,
                        ease: "linear",
                      }}
                      style={{ transformOrigin: "0% 50%" }}
                      className="h-full w-full bg-white"
                    />
                  )
                ) : (
                  <div className="h-full w-0" />
                )}
              </div>
              <p
                className={`mt-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "text-white"
                    : "text-zinc-500 group-hover:text-zinc-300"
                }`}
              >
                {screen.label}
              </p>
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-center text-sm text-zinc-400 sm:text-left">
        {current.caption}
      </p>
    </div>
  );
}