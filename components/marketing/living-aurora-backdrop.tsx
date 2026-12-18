"use client";

import * as React from "react";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";
import {
  Bell,
  CheckCircle2,
  Flame,
  KeyRound,
  Lock,
  RefreshCw,
} from "lucide-react";

export function LivingAuroraBackdrop() {
  const { scrollY } = useScroll();
  const smoothScroll = useSpring(scrollY, {
    stiffness: 90,
    damping: 26,
    mass: 0.5,
  });

  // Multi-depth 3D parallax speeds
  const ySlow = useTransform(smoothScroll, [0, 2200], [0, -140]);
  const yMedium = useTransform(smoothScroll, [0, 2200], [0, -280]);
  const yFast = useTransform(smoothScroll, [0, 2200], [0, -420]);
  const rotateSlow = useTransform(smoothScroll, [0, 2200], [0, 14]);
  const rotateReverse = useTransform(smoothScroll, [0, 2200], [0, -16]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#04060E]"
    >
      {/* Pure CSS GPU Keyframes for Continuous Liquid Wave & 3D Float */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes studyosWaveDrift1 {
              0%, 100% { transform: translate3d(-4%, 0%, 0) scaleY(1) rotate(-2deg); }
              50% { transform: translate3d(4%, -3%, 0) scaleY(1.08) rotate(2deg); }
            }
            @keyframes studyosWaveDrift2 {
              0%, 100% { transform: translate3d(3%, 2%, 0) scaleY(1.05) rotate(2deg); }
              50% { transform: translate3d(-5%, -2%, 0) scaleY(0.95) rotate(-2deg); }
            }
            @keyframes studyosShardFloatA {
              0%, 100% { transform: translate3d(0, 0px, 0) rotate(-6deg); }
              50% { transform: translate3d(0, -16px, 0) rotate(-3deg); }
            }
            @keyframes studyosShardFloatB {
              0%, 100% { transform: translate3d(0, 0px, 0) rotate(5deg); }
              50% { transform: translate3d(0, -20px, 0) rotate(8deg); }
            }
            @keyframes studyosShardFloatC {
              0%, 100% { transform: translate3d(0, 0px, 0) rotate(-4deg); }
              50% { transform: translate3d(0, -14px, 0) rotate(-7deg); }
            }
            .aurora-wave-1 { animation: studyosWaveDrift1 16s ease-in-out infinite; }
            .aurora-wave-2 { animation: studyosWaveDrift2 21s ease-in-out infinite; }
            .shard-float-a { animation: studyosShardFloatA 7.5s ease-in-out infinite; }
            .shard-float-b { animation: studyosShardFloatB 9s ease-in-out infinite; }
            .shard-float-c { animation: studyosShardFloatC 8.2s ease-in-out infinite; }
          `,
        }}
      />

      {/* ===================================================================
          LAYER 1: DEEP NEBULA GLOW POOLS
         =================================================================== */}
      <div className="absolute -top-36 left-1/2 h-[540px] w-[960px] -translate-x-1/2 rounded-full bg-gradient-to-r from-violet-600/25 via-fuchsia-600/15 to-cyan-500/20 blur-[130px]" />
      <div className="absolute top-[38%] -left-36 h-[460px] w-[460px] rounded-full bg-cyan-500/15 blur-[120px]" />
      <div className="absolute bottom-[-8%] -right-28 h-[520px] w-[520px] rounded-full bg-purple-600/20 blur-[130px]" />

      {/* ===================================================================
          LAYER 2: FLOWING LIQUID AURORA SILK WAVES
         =================================================================== */}
      <svg
        viewBox="0 0 1440 800"
        fill="none"
        preserveAspectRatio="none"
        className="aurora-wave-1 absolute inset-0 h-full w-full opacity-65"
      >
        <defs>
          <linearGradient id="auroraSilkA" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.28" />
            <stop offset="48%" stopColor="#8B5CF6" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#D946EF" stopOpacity="0.2" />
          </linearGradient>
          <filter id="auroraBlurHeavy" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="36" />
          </filter>
        </defs>
        <path
          d="M-120,260 C220,120 480,440 820,240 C1120,70 1320,310 1560,180 L1560,420 C1280,520 1060,270 760,440 C440,620 180,320 -120,460 Z"
          fill="url(#auroraSilkA)"
          filter="url(#auroraBlurHeavy)"
        />
      </svg>

      <svg
        viewBox="0 0 1440 800"
        fill="none"
        preserveAspectRatio="none"
        className="aurora-wave-2 absolute inset-0 h-full w-full opacity-55"
      >
        <defs>
          <linearGradient id="auroraSilkB" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.24" />
            <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0.28" />
          </linearGradient>
        </defs>
        <path
          d="M-100,560 C260,410 540,690 890,510 C1180,360 1360,580 1560,470 L1560,720 C1260,790 980,560 690,710 C380,860 140,620 -100,740 Z"
          fill="url(#auroraSilkB)"
          filter="url(#auroraBlurHeavy)"
        />
      </svg>

      {/* Subtle Crisp Luminous Wave Filaments */}
      <svg
        viewBox="0 0 1440 700"
        fill="none"
        preserveAspectRatio="none"
        className="aurora-wave-1 absolute inset-x-0 top-12 h-[560px] w-full opacity-35"
      >
        <path
          d="M-80,290 C280,140 560,430 920,230 C1180,90 1350,270 1520,170"
          stroke="url(#auroraSilkA)"
          strokeWidth="2"
        />
        <path
          d="M-80,340 C300,190 580,480 940,280 C1200,140 1360,320 1520,220"
          stroke="url(#auroraSilkB)"
          strokeWidth="1.25"
        />
      </svg>

      {/* ===================================================================
          LAYER 3: FLOATING 3D PARALLAX STUDYOS SHARDS
         =================================================================== */}

      {/* SHARD 1 (Top-Left): Strict Lockdown Timer Ring */}
      <motion.div
        style={{ y: yMedium, rotate: rotateSlow }}
        className="absolute left-[3%] top-[13%] sm:left-[6%] sm:top-[15%]"
      >
        <div className="shard-float-a flex items-center gap-3 rounded-2xl border border-cyan-400/25 bg-[#0B1124]/65 px-3.5 py-2.5 shadow-[0_18px_45px_rgba(0,0,0,0.65),0_0_30px_rgba(34,211,238,0.16)] backdrop-blur-md">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-300/35 bg-cyan-500/15">
            <Lock className="h-4 w-4 text-cyan-300" />
          </div>
          <div>
            <div className="font-mono text-xs font-extrabold tracking-wider text-white sm:text-sm">
              45:00
            </div>
            <div className="text-[10px] font-medium text-cyan-300/85">
              Strict Lockdown
            </div>
          </div>
        </div>
      </motion.div>

      {/* SHARD 2 (Top-Right): INST-94K2XP Sync Key Pill */}
      <motion.div
        style={{ y: yFast, rotate: rotateReverse }}
        className="absolute right-[3%] top-[16%] sm:right-[7%] sm:top-[18%]"
      >
        <div className="shard-float-b flex items-center gap-2.5 rounded-2xl border border-violet-400/30 bg-[#0D1126]/65 px-3.5 py-2.5 shadow-[0_18px_45px_rgba(0,0,0,0.65),0_0_32px_rgba(139,92,246,0.2)] backdrop-blur-md">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-300/35 bg-violet-500/20">
            <KeyRound className="h-4 w-4 text-violet-300" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-mono text-xs font-bold tracking-widest text-violet-200">
              <span>INST-94K2XP</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
            </div>
            <div className="text-[10px] text-slate-400">Batch Sync Active</div>
          </div>
        </div>
      </motion.div>

      {/* SHARD 3 (Mid-Left): 92% Exam Readiness Gauge */}
      <motion.div
        style={{ y: ySlow }}
        className="hidden md:block md:left-[4%] md:top-[48%] absolute"
      >
        <div className="shard-float-c w-44 rounded-2xl border border-emerald-400/25 bg-[#0B1124]/60 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-md">
          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-300">
            <span>Exam Readiness</span>
            <span className="font-mono text-xs font-bold text-emerald-300">
              92%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[92%] rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400" />
          </div>
          <div className="mt-2 flex items-center gap-1 text-[10px] text-emerald-300/85">
            <CheckCircle2 className="h-3 w-3" />
            <span>23 / 25 Chapters Done</span>
          </div>
        </div>
      </motion.div>

      {/* SHARD 4 (Mid-Right): 12:00 AM Midnight Auto-Reset */}
      <motion.div
        style={{ y: yMedium }}
        className="hidden md:block md:right-[5%] md:top-[52%] absolute"
      >
        <div className="shard-float-a flex items-center gap-2.5 rounded-2xl border border-fuchsia-400/25 bg-[#0E1025]/60 px-3.5 py-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-md">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-fuchsia-300/30 bg-fuchsia-500/15">
            <RefreshCw className="h-4 w-4 text-fuchsia-300" />
          </div>
          <div>
            <div className="font-mono text-xs font-bold text-white">
              12:00 AM Reset
            </div>
            <div className="text-[10px] text-fuchsia-200/80">
              Daily Routines Synced
            </div>
          </div>
        </div>
      </motion.div>

      {/* SHARD 5 (Lower-Left): Lock-Screen Push Alert Shard */}
      <motion.div
        style={{ y: yFast }}
        className="absolute bottom-[12%] left-[4%] sm:left-[9%]"
      >
        <div className="shard-float-b flex items-center gap-2.5 rounded-2xl border border-white/15 bg-[#0B1022]/60 px-3.5 py-2.5 shadow-[0_18px_45px_rgba(0,0,0,0.7)] backdrop-blur-md">
          <Bell className="h-4 w-4 text-amber-300" />
          <div>
            <div className="text-[11px] font-semibold text-white">
              Physics DPP-04 Assigned
            </div>
            <div className="text-[10px] text-slate-400">
              Lock-screen alert • Just now
            </div>
          </div>
        </div>
      </motion.div>

      {/* SHARD 6 (Lower-Right): 18-Day Consistency Streak */}
      <motion.div
        style={{ y: ySlow }}
        className="hidden sm:block sm:bottom-[14%] sm:right-[9%] absolute"
      >
        <div className="shard-float-c flex items-center gap-2.5 rounded-2xl border border-amber-400/25 bg-[#0B1022]/60 px-3.5 py-2.5 shadow-[0_18px_45px_rgba(0,0,0,0.7)] backdrop-blur-md">
          <Flame className="h-4 w-4 text-amber-400" />
          <div>
            <div className="font-mono text-xs font-bold text-white">
              18-Day Streak
            </div>
            <div className="text-[10px] text-amber-200/80">
              Top 5% Focus Momentum
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}