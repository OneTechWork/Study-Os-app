"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { IstStudySlotKey } from "@/lib/queries/institute-dashboard";

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function useSafeSvgId(suffix: string): string {
  const reactId = React.useId();
  return `${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}-${suffix}`;
}

function formatAnimatedNumberValue(
  val: number,
  decimals: number,
  prefix: string,
  suffix: string,
): string {
  const safe = Number.isFinite(val) ? val : 0;
  const factor = Math.pow(10, decimals);
  const formatted =
    decimals > 0
      ? (Math.round(safe * factor) / factor).toFixed(decimals)
      : String(Math.round(safe));
  return `${prefix}${formatted}${suffix}`;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  durationMs = 700,
  className,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  className?: string;
}) {
  const spanRef = React.useRef<HTMLSpanElement | null>(null);
  const currentRef = React.useRef(0);

  React.useEffect(() => {
    const from = currentRef.current;
    const to = Number.isFinite(value) ? value : 0;
    const el = spanRef.current;

    if (Math.abs(from - to) < 0.0001) {
      currentRef.current = to;
      if (el) {
        el.textContent = formatAnimatedNumberValue(
          to,
          decimals,
          prefix,
          suffix,
        );
      }
      return;
    }

    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / durationMs));
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (to - from) * eased;
      currentRef.current = next;
      if (spanRef.current) {
        spanRef.current.textContent = formatAnimatedNumberValue(
          next,
          decimals,
          prefix,
          suffix,
        );
      }
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
        if (spanRef.current) {
          spanRef.current.textContent = formatAnimatedNumberValue(
            to,
            decimals,
            prefix,
            suffix,
          );
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, decimals, prefix, suffix, durationMs]);

  return (
    <span ref={spanRef} className={cn("tabular-nums", className)}>
      {formatAnimatedNumberValue(0, decimals, prefix, suffix)}
    </span>
  );
}

/**
 * Monotone Cubic Hermite Spline (Fritsch-Carlson) — smooth wave curves
 * that never dip below the 0h baseline.
 */
function buildMonotoneSvgPath(
  points: Array<{ x: number; y: number }>,
  minY?: number,
  maxY?: number,
): string {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  const dx: number[] = [];
  const dy: number[] = [];
  const slopes: number[] = [];

  for (let i = 0; i < n - 1; i += 1) {
    const deltaX = points[i + 1].x - points[i].x || 1;
    const deltaY = points[i + 1].y - points[i].y;
    dx.push(deltaX);
    dy.push(deltaY);
    slopes.push(deltaY / deltaX);
  }

  const tangents: number[] = [slopes[0]];
  for (let i = 1; i < n - 1; i += 1) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents.push(0);
    } else {
      tangents.push((slopes[i - 1] + slopes[i]) / 2);
    }
  }
  tangents.push(slopes[n - 2]);

  for (let i = 0; i < n - 1; i += 1) {
    if (Math.abs(slopes[i]) < 1e-6) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const alpha = tangents[i] / slopes[i];
      const beta = tangents[i + 1] / slopes[i];
      const hypot = Math.hypot(alpha, beta);
      if (hypot > 3) {
        const scale = 3 / hypot;
        tangents[i] = scale * alpha * slopes[i];
        tangents[i + 1] = scale * beta * slopes[i];
      }
    }
  }

  const clampY = (val: number) => {
    let v = val;
    if (typeof minY === "number") v = Math.max(minY, v);
    if (typeof maxY === "number") v = Math.min(maxY, v);
    return v;
  };

  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const segLen = dx[i] / 3;
    const cp1x = points[i].x + segLen;
    const cp1y = clampY(points[i].y + tangents[i] * segLen);
    const cp2x = points[i + 1].x - segLen;
    const cp2y = clampY(points[i + 1].y - tangents[i + 1] * segLen);

    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${points[i + 1].x.toFixed(1)} ${points[i + 1].y.toFixed(1)}`;
  }

  return path;
}

export interface ComboChartDayPoint {
  dateKey: string;
  shortLabel: string;
  studyHours: number;
  activeStudentsCount: number;
  tasksCompleted: number;
}

/**
 * 1. Student-Dashboard-Matched "Study Performance" Chart
 *    - Dotted target curve (indigo/violet dashed)
 *    - Glowing Cyan -> Violet -> Pink logged study curve + subtle gradient fill
 */
export const StudentStylePerformanceChart = React.memo(
  function StudentStylePerformanceChart({
    series,
    activeTargetStudentCount = 1,
    analyticsHref = "/institute/analytics",
  }: {
    series: ComboChartDayPoint[];
    activeTargetStudentCount?: number;
    analyticsHref?: string;
  }) {
  const uid = useSafeSvgId("student-perf");
  const [range, setRange] = React.useState<7 | 14 | 30>(14);
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const visiblePoints = React.useMemo(
    () => series.slice(-range),
    [series, range],
  );

  React.useEffect(() => {
    setHoverIdx(null);
  }, [range, series.length]);

  const w = 680;
  const h = 235;
  const padLeft = 32;
  const padRight = 16;
  const padTop = 26;
  const padBottom = 28;
  const plotW = w - padLeft - padRight;
  const plotH = h - padTop - padBottom;
  const baselineY = padTop + plotH;

  // Daily target = 2h per active student (capped cleanly so scale stays readable)
  const targetHoursPerDay = Math.max(2, activeTargetStudentCount * 2);
  const rawMax = Math.max(
    6,
    targetHoursPerDay * 1.25,
    ...visiblePoints.map((p) => p.studyHours),
  );
  const maxYHours = Math.ceil(rawMax / 2) * 2;
  const yTicks = [0, maxYHours * 0.25, maxYHours * 0.5, maxYHours * 0.75, maxYHours];

  const loggedCoords = visiblePoints.map((pt, idx) => {
    const x =
      padLeft +
      (visiblePoints.length === 1
        ? plotW / 2
        : (idx / (visiblePoints.length - 1)) * plotW);
    const y = baselineY - (pt.studyHours / maxYHours) * plotH;
    return { ...pt, x, y };
  });

  // Gentle target wave matching the dotted target curve in Student Dashboard
  const targetCoords = visiblePoints.map((pt, idx) => {
    const x =
      padLeft +
      (visiblePoints.length === 1
        ? plotW / 2
        : (idx / (visiblePoints.length - 1)) * plotW);
    const waveMod = 1 + 0.14 * Math.sin((idx / Math.max(1, visiblePoints.length - 1)) * Math.PI * 1.6);
    const yVal = Math.min(maxYHours * 0.9, targetHoursPerDay * waveMod);
    const y = baselineY - (yVal / maxYHours) * plotH;
    return { x, y, targetHours: Number(yVal.toFixed(1)) };
  });

  const loggedLine = buildMonotoneSvgPath(loggedCoords, padTop, baselineY);
  const loggedArea =
    loggedCoords.length > 0
      ? `${loggedLine} L ${loggedCoords[loggedCoords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${loggedCoords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
      : "";

  const targetLine = buildMonotoneSvgPath(targetCoords, padTop, baselineY);

  const activeNode =
    hoverIdx !== null && loggedCoords[hoverIdx] ? loggedCoords[hoverIdx] : null;
  const n = visiblePoints.length;
  const colHitW = n > 0 ? plotW / n : plotW;

  const mobileTickSet = React.useMemo(() => {
    if (n <= 7) return new Set([0, 2, 4, Math.max(0, n - 1)]);
    if (n <= 14) return new Set([0, 4, 9, n - 1]);
    return new Set([0, 9, 19, n - 1]);
  }, [n]);

  const desktopTickSet = React.useMemo(() => {
    if (n <= 7) return new Set(Array.from({ length: n }, (_, i) => i));
    if (n <= 14) return new Set([0, 2, 4, 6, 8, 10, n - 1]);
    return new Set([0, 5, 10, 15, 20, 25, n - 1]);
  }, [n]);

  const tooltipW = 160;
  const tooltipH = 36;
  const tooltipX = activeNode
    ? Math.max(
        padLeft,
        Math.min(w - padRight - tooltipW, activeNode.x - tooltipW / 2),
      )
    : padLeft;
  const tooltipY = activeNode
    ? Math.max(4, activeNode.y - tooltipH - 12)
    : 6;

  return (
    <div className="flex h-full flex-col justify-between">
      {/* Header matching Student Dashboard "Study Performance" */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Study Performance</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Daily logged self-study hours vs. target curve
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Range Pills */}
          <div className="inline-flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-0.5">
            {([7, 14, 30] as const).map((days) => {
              const active = range === days;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRange(days)}
                  className={cn(
                    "relative min-h-[26px] touch-manipulation rounded-lg px-2 font-mono text-[10.5px] font-semibold transition-colors cursor-pointer",
                    active ? "text-white" : "text-slate-400 hover:text-white",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="student-perf-range"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-lg border border-violet-400/45 bg-violet-600/35"
                    />
                  )}
                  <span className="relative z-10">{days}D</span>
                </button>
              );
            })}
          </div>

          <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-300 sm:inline-flex">
            <span className="h-2 w-2 rounded-full bg-violet-400 shadow-[0_0_8px_#a78bfa]" />
            Logged
          </span>

          <a
            href={analyticsHref}
            className="glass-subcard inline-flex min-h-[30px] items-center gap-1 rounded-xl px-3 py-1 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white"
          >
            <span>Full Analytics</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
          </a>
        </div>
      </div>

      {/* SVG Graph matching Student Dashboard Cyan -> Violet -> Pink curve */}
      <div className="relative mt-3 w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="h-[215px] w-full select-none overflow-visible sm:h-[240px]"
          role="img"
          aria-label="Study performance curve"
        >
          <defs>
            <linearGradient id={`${uid}-area`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.22" />
              <stop offset="65%" stopColor="#22d3ee" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#080d1e" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${uid}-stroke`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="52%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
            <filter id={`${uid}-glow`} x="-10%" y="-20%" width="120%" height="140%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle Horizontal Dashed Gridlines */}
          {yTicks.map((tick, idx) => {
            const yPos = baselineY - (tick / maxYHours) * plotH;
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={yPos}
                  x2={w - padRight}
                  y2={yPos}
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft - 8}
                  y={yPos + 3.5}
                  textAnchor="end"
                  fill="rgba(148,163,184,0.65)"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {Number.isInteger(tick) ? tick : tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          <g key={`perf-curves-${range}`}>
            {/* Dotted Target Curve (Exact Student Dashboard Style) */}
            {targetLine && (
              <motion.path
                d={targetLine}
                fill="none"
                stroke="rgba(129, 140, 248, 0.45)"
                strokeWidth="2"
                strokeDasharray="3 4"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.9, delay: 0.1, ease: SMOOTH_EASE }}
              />
            )}

            {/* Logged Area Fill */}
            {loggedArea && (
              <motion.path
                d={loggedArea}
                fill={`url(#${uid}-area)`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.85, delay: 0.25, ease: SMOOTH_EASE }}
              />
            )}

            {/* Main Cyan -> Violet -> Pink Curve */}
            {loggedLine && (
              <motion.path
                d={loggedLine}
                fill="none"
                stroke={`url(#${uid}-stroke)`}
                strokeWidth="3"
                strokeLinecap="round"
                filter={`url(#${uid}-glow)`}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 1.0, delay: 0.15, ease: SMOOTH_EASE }}
              />
            )}
          </g>

          {/* Active Hover/Tap Crosshair & Tooltip */}
          {activeNode && (
            <>
              <line
                x1={activeNode.x}
                y1={activeNode.y}
                x2={activeNode.x}
                y2={baselineY}
                stroke="rgba(167,139,250,0.4)"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <circle
                cx={activeNode.x}
                cy={activeNode.y}
                r="8"
                fill="rgba(236,72,153,0.22)"
              />
              <circle
                cx={activeNode.x}
                cy={activeNode.y}
                r="4.5"
                fill="#0b1020"
                stroke="#ffffff"
                strokeWidth="2.2"
              />

              <g transform={`translate(${tooltipX}, ${tooltipY})`}>
                <rect
                  x="0"
                  y="0"
                  width={tooltipW}
                  height={tooltipH}
                  rx="10"
                  fill="#0f172a"
                  stroke="rgba(167,139,250,0.5)"
                  strokeWidth="1"
                />
                <text
                  x="10"
                  y="14"
                  fill="#94a3b8"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {activeNode.shortLabel} &bull; {activeNode.activeStudentsCount} active
                </text>
                <text
                  x="10"
                  y="28"
                  fill="#ffffff"
                  fontSize="10.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {activeNode.studyHours}h study &bull; {activeNode.tasksCompleted} tasks
                </text>
              </g>
            </>
          )}

          {/* X-Axis Labels */}
          {loggedCoords.map((pt, idx) => {
            const onMobile = mobileTickSet.has(idx);
            const onDesktop = desktopTickSet.has(idx);
            if (!onMobile && !onDesktop) return null;

            const visibilityClass =
              onMobile && onDesktop
                ? ""
                : onDesktop
                  ? "hidden sm:block"
                  : "sm:hidden";

            return (
              <text
                key={`x-${pt.dateKey}`}
                x={pt.x}
                y={h - 7}
                textAnchor="middle"
                fill={
                  hoverIdx === idx
                    ? "#e2e8f0"
                    : "rgba(148,163,184,0.75)"
                }
                fontSize="10"
                fontFamily="monospace"
                className={visibilityClass}
              >
                {pt.shortLabel}
              </text>
            );
          })}

          {/* Touch & Hover Columns */}
          {loggedCoords.map((pt, idx) => (
            <rect
              key={`hit-${pt.dateKey}`}
              x={pt.x - colHitW / 2}
              y={padTop - 8}
              width={colHitW}
              height={plotH + 12}
              fill="transparent"
              className="cursor-pointer"
              style={{ touchAction: "manipulation" }}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              onPointerDown={() =>
                setHoverIdx((prev) => (prev === idx ? null : idx))
              }
            />
          ))}
        </svg>
      </div>
    </div>
  );
});

export interface DonutSliceItem {
  id: string;
  label: string;
  minutes: number;
  hexColor: string;
}

export type DonutMode = "subject" | "batch" | "slot";

/**
 * 2. Student-Dashboard-Matched "Subject Mix" Rounded-Cap Donut Card
 *    - Thick rounded-cap segments with clean spacing
 *    - Centered total hours ("2.3h" / "30d total")
 *    - Inline horizontal dot legend at the bottom
 */
export const StudentStyleDonutCard = React.memo(
  function StudentStyleDonutCard({
    mode,
    onModeChange,
    slices,
    middleTabLabel = "Batch",
  }: {
    mode: DonutMode;
    onModeChange: (m: DonutMode) => void;
    slices: DonutSliceItem[];
    middleTabLabel?: string;
  }) {
  const [selectedIdx, setSelectedIdx] = React.useState<number | null>(null);

  React.useEffect(() => {
    setSelectedIdx(null);
  }, [mode, slices.length]);

  const totalMinutes = slices.reduce((sum, s) => sum + s.minutes, 0);
  const totalHours = Number((totalMinutes / 60).toFixed(1));

  const r = 56;
  const c = 2 * Math.PI * r;
  let runningOffset = 0;

  const activeSlice =
    selectedIdx !== null && slices[selectedIdx] ? slices[selectedIdx] : null;
  const activePct =
    activeSlice && totalMinutes > 0
      ? Math.round((activeSlice.minutes / totalMinutes) * 100)
      : 100;

  return (
    <div className="flex h-full flex-col justify-between">
      {/* Header matching Student Dashboard "Subject Mix" */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white">Subject Mix</h2>

        <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-0.5">
          {(
            [
              { id: "subject", label: "Subject" },
              { id: "batch", label: middleTabLabel },
              { id: "slot", label: "Window" },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onModeChange(tab.id)}
                className={cn(
                  "relative min-h-[26px] touch-manipulation rounded-lg px-2 text-[10.5px] font-semibold transition-colors cursor-pointer",
                  active ? "text-white" : "text-slate-400 hover:text-white",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="student-mix-mode"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-lg bg-white/[0.09]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Centered Thick Rounded-Cap Donut */}
      <div className="my-3 flex flex-col items-center justify-center">
        <div className="relative flex h-[156px] w-[156px] items-center justify-center">
          <svg
            key={`student-donut-${mode}`}
            viewBox="0 0 150 150"
            className="h-full w-full -rotate-90 overflow-visible"
            aria-hidden="true"
          >
            <circle
              cx="75"
              cy="75"
              r={r}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="15"
            />

            {totalMinutes > 0 &&
              slices.map((slice, idx) => {
                const frac = slice.minutes / totalMinutes;
                const arcLen = frac * c;
                const gap = slices.length > 1 ? 14 : 0;
                const visibleLen = Math.max(4, arcLen - gap);
                const dashOffset = -(runningOffset + gap / 2);
                runningOffset += arcLen;
                const isSelected = selectedIdx === idx;

                return (
                  <motion.circle
                    key={slice.id}
                    cx="75"
                    cy="75"
                    r={r}
                    fill="none"
                    stroke={slice.hexColor}
                    strokeWidth={isSelected ? 17 : 15}
                    strokeLinecap="round"
                    strokeDashoffset={dashOffset}
                    initial={{ strokeDasharray: `0 ${c}`, opacity: 0 }}
                    animate={{
                      strokeDasharray: `${visibleLen} ${c}`,
                      opacity: selectedIdx === null || isSelected ? 1 : 0.4,
                    }}
                    transition={{
                      duration: 0.85,
                      delay: 0.15 + idx * 0.08,
                      ease: SMOOTH_EASE,
                    }}
                    className="cursor-pointer transition-[stroke-width] duration-300"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onMouseLeave={() => setSelectedIdx(null)}
                    onClick={() =>
                      setSelectedIdx((prev) => (prev === idx ? null : idx))
                    }
                  />
                );
              })}
          </svg>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.25, ease: SMOOTH_EASE }}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center"
          >
            {activeSlice ? (
              <>
                <span className="font-mono text-xl font-bold text-white tabular-nums">
                  {activePct}%
                </span>
                <span className="line-clamp-1 max-w-[88px] text-[10.5px] font-medium text-slate-300">
                  {activeSlice.label}
                </span>
              </>
            ) : (
              <>
                <span className="font-mono text-xl font-bold text-white tabular-nums">
                  <AnimatedNumber value={totalHours} decimals={1} suffix="h" />
                </span>
                <span className="text-[11px] font-medium text-slate-400">
                  30d total
                </span>
              </>
            )}
          </motion.div>
        </div>
      </div>

      {/* Inline Bottom Dot Legend (Exact Student Dashboard Style) */}
      {slices.length === 0 ? (
        <p className="text-center text-xs text-slate-400">
          No study sessions logged yet
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1 text-xs">
          {slices.slice(0, 4).map((slice, idx) => {
            const pct =
              totalMinutes > 0
                ? Math.round((slice.minutes / totalMinutes) * 100)
                : 0;
            return (
              <button
                key={slice.id}
                type="button"
                onMouseEnter={() => setSelectedIdx(idx)}
                onMouseLeave={() => setSelectedIdx(null)}
                onClick={() =>
                  setSelectedIdx((prev) => (prev === idx ? null : idx))
                }
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.hexColor }}
                />
                <span className="max-w-[76px] truncate font-medium">
                  {slice.label}
                </span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {pct}%
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});

/**
 * 3. Student-Dashboard-Matched "30-Day Study Consistency" Pill-Block Heatmap
 */
export const InstituteConsistencyHeatmap = React.memo(
  function InstituteConsistencyHeatmap({
    series,
    directoryHref = "/institute/students",
  }: {
    series: ComboChartDayPoint[];
    directoryHref?: string;
  }) {
  const [selectedIdx, setSelectedIdx] = React.useState<number | null>(null);

  const activeDaysCount = React.useMemo(
    () => series.filter((d) => d.studyHours > 0).length,
    [series],
  );

  const maxHours = React.useMemo(
    () => Math.max(1, ...series.map((d) => d.studyHours)),
    [series],
  );

  const getBlockStyle = (hours: number): string => {
    if (hours <= 0) {
      return "border-white/[0.06] bg-white/[0.03] hover:border-white/20";
    }
    const ratio = hours / maxHours;
    if (ratio < 0.35) {
      return "border-violet-400/35 bg-violet-500/25 hover:border-violet-300";
    }
    if (ratio < 0.7) {
      return "border-violet-400/55 bg-violet-500/50 shadow-[0_0_12px_rgba(139,92,246,0.28)] hover:border-violet-200";
    }
    return "border-cyan-300/70 bg-gradient-to-b from-cyan-400/80 to-violet-500/80 shadow-[0_0_14px_rgba(34,211,238,0.4)] hover:border-white";
  };

  const activeDay =
    selectedIdx !== null && series[selectedIdx] ? series[selectedIdx] : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-white">
              30-Day Study Consistency
            </h2>
            <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-violet-200 tabular-nums">
              {activeDaysCount} / {series.length} active days
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {activeDay
              ? `${activeDay.shortLabel}: ${activeDay.studyHours}h logged across ${activeDay.activeStudentsCount} student(s) • ${activeDay.tasksCompleted} task(s) done`
              : "Every block represents a day of student focus sessions. Hover or tap any square for exact hours."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>Less</span>
            <span className="h-3 w-3 rounded-[4px] border border-white/[0.06] bg-white/[0.03]" />
            <span className="h-3 w-3 rounded-[4px] border border-violet-400/35 bg-violet-500/25" />
            <span className="h-3 w-3 rounded-[4px] border border-violet-400/55 bg-violet-500/50" />
            <span className="h-3 w-3 rounded-[4px] border border-cyan-300/70 bg-cyan-400/80" />
            <span>More</span>
          </div>

          <Link
            href={directoryHref}
            className="glass-subcard inline-flex min-h-[30px] items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white"
          >
            <span>Student Roster</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
          </Link>
        </div>
      </div>

      {/* 30-Day Pill Block Grid (Exact Student Dashboard Consistency Card Aesthetic) */}
      <div className="mt-4 grid grid-cols-10 gap-1.5 sm:grid-cols-15 lg:grid-cols-30 sm:gap-2">
        {series.map((day, idx) => (
          <motion.button
            key={day.dateKey}
            type="button"
            initial={{ opacity: 0, scaleY: 0.4 }}
            animate={{ opacity: 1, scaleY: 1 }}
            transition={{
              duration: 0.35,
              delay: 0.12 + idx * 0.015,
              ease: SMOOTH_EASE,
            }}
            onMouseEnter={() => setSelectedIdx(idx)}
            onMouseLeave={() => setSelectedIdx(null)}
            onClick={() =>
              setSelectedIdx((prev) => (prev === idx ? null : idx))
            }
            title={`${day.shortLabel}: ${day.studyHours}h`}
            aria-label={`${day.shortLabel}: ${day.studyHours} hours`}
            className={cn(
              "h-8 w-full rounded-md border transition-all cursor-pointer sm:h-10",
              getBlockStyle(day.studyHours),
              selectedIdx === idx && "ring-1 ring-white",
            )}
          />
        ))}
      </div>
    </div>
  );
});

export const FocusVsHomeworkComboChart = StudentStylePerformanceChart;
export const MultiModeGlowDonutChart = StudentStyleDonutCard;
export type { IstStudySlotKey };