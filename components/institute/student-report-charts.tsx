"use client";

import * as React from "react";
import {
  Clock,
  GraduationCap,
  Layers,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  InstituteStudentReportData,
  StudentDailyTrendItem,
  StudentSubjectFocusItem,
  StudentTestSeriesPoint,
  StudentTimeSlotItem,
  StudentWeekdayItem,
} from "@/lib/queries/institute-student-report";
import type { SubjectColor } from "@/types";

const COLOR_HEX: Record<SubjectColor, string> = {
  violet: "#8b5cf6",
  cyan: "#22d3ee",
  emerald: "#34d399",
  amber: "#fbbf24",
  rose: "#fb7185",
  blue: "#38bdf8",
};

const EXTRA_DONUT_HEX = [
  "#a78bfa",
  "#22d3ee",
  "#34d399",
  "#fbbf24",
  "#fb7185",
  "#60a5fa",
];

function useSafeSvgId(suffix: string): string {
  const reactId = React.useId();
  return `${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}-${suffix}`;
}

function formatDurationShort(minutes: number): string {
  if (minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function buildSmoothSvgPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return path;
}

/* ============================================================================
   1. Student Momentum Gauge Ring SVG + Peer Benchmark Badge
============================================================================ */
export function StudentMomentumGaugeSvg({
  score,
  label,
  weightsSummary,
  peerBenchmark,
}: {
  score: number | null;
  label: string;
  weightsSummary: string;
  peerBenchmark: InstituteStudentReportData["peerBenchmark"];
}) {
  const uid = useSafeSvgId("student-momentum");
  const hasScore = score !== null && Number.isFinite(score);
  const clamped = hasScore ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  const r = 44;
  const c = 2 * Math.PI * r;
  const dashOffset = hasScore ? c - (clamped / 100) * c : c;

  const deltaMins = peerBenchmark.deltaMinutes7d;
  const deltaPositive = deltaMins >= 0;

  return (
    <div className="glass-subcard flex items-center gap-4 self-start rounded-2xl border border-violet-400/25 bg-[#090e1d]/75 px-4 py-3.5 lg:self-center">
      <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden">
        <svg
          viewBox="0 0 110 110"
          className="h-full w-full -rotate-90 overflow-hidden"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-grad`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="50%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
            <filter id={`${uid}-glow`} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <circle
            cx="55"
            cy="55"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="8.5"
            strokeDasharray={hasScore ? undefined : "4 5"}
          />
          {hasScore && (
            <circle
              cx="55"
              cy="55"
              r={r}
              fill="none"
              stroke={`url(#${uid}-grad)`}
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={dashOffset}
              filter={`url(#${uid}-glow)`}
              className="transition-[stroke-dashoffset] duration-700 ease-out"
            />
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={cn(
              "font-mono font-bold tracking-tight text-white tabular-nums",
              hasScore ? "text-xl" : "text-xs text-slate-300",
            )}
          >
            {hasScore ? clamped : "Baseline"}
          </span>
          <span className="text-[8.5px] font-semibold uppercase tracking-widest text-cyan-300">
            {hasScore ? "Momentum" : "Pending"}
          </span>
        </div>
      </div>

      <div className="min-w-0 space-y-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          360&deg; Momentum Index
        </p>
        <p className="text-sm font-bold text-white">{label}</p>

        {peerBenchmark.hasPeers ? (
          <div
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold",
              deltaPositive
                ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                : "border-rose-400/35 bg-rose-500/15 text-rose-200",
            )}
            title={`Peer average in ${peerBenchmark.peerScopeLabel}: ${formatDurationShort(peerBenchmark.batchAvgFocusMinutes7d)}`}
          >
            {deltaPositive ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            <span>
              {deltaPositive ? "+" : "-"}
              {formatDurationShort(Math.abs(deltaMins))} vs peer avg (7d)
            </span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-slate-300">
            <Users className="h-3 w-3 text-slate-400" />
            <span>Only student in batch</span>
          </div>
        )}

        <p className="truncate text-[10px] text-slate-400" title={weightsSummary}>
          {weightsSummary}
        </p>
      </div>
    </div>
  );
}

/* ============================================================================
   2. 14D / 30D Daily Trend + 7-Day Rolling Moving Average Chart
============================================================================ */
export function StudentDailyTrendChart({
  series,
}: {
  series: StudentDailyTrendItem[];
}) {
  const uid = useSafeSvgId("daily-trend");
  const [range, setRange] = React.useState<14 | 30>(14);
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const visiblePoints = React.useMemo(
    () => series.slice(-range),
    [series, range],
  );

  React.useEffect(() => {
    setHoverIdx(null);
  }, [range, series.length]);

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < visiblePoints.length
      ? hoverIdx
      : visiblePoints.length > 0
        ? visiblePoints.length - 1
        : null;

  const w = 680;
  const h = 245;
  const padLeft = 40;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 34;
  const plotW = w - padLeft - padRight;
  const plotH = h - padTop - padBottom;

  const dailyGoalMinutes = visiblePoints[0]?.dailyGoalMinutes ?? 120;
  const maxMinutes = Math.max(
    dailyGoalMinutes * 1.25,
    120,
    ...visiblePoints.map((p) => Math.max(p.minutes, p.rollingAvg7dMinutes) * 1.15),
  );

  const n = visiblePoints.length;
  const stepX = n > 0 ? plotW / n : plotW;
  const barWidth = Math.max(6, Math.min(20, stepX * 0.5));

  const rollingPts = visiblePoints.map((pt, idx) => ({
    x: padLeft + idx * stepX + stepX / 2,
    y: padTop + plotH - (pt.rollingAvg7dMinutes / maxMinutes) * plotH,
  }));

  const splinePath = buildSmoothSvgPath(rollingPts);
  const goalY = Math.max(
    padTop + 4,
    Math.min(
      padTop + plotH - 4,
      padTop + plotH - (dailyGoalMinutes / maxMinutes) * plotH,
    ),
  );

  const activePoint =
    activeIdx !== null ? visiblePoints[activeIdx] : undefined;
  const activeCoord = activeIdx !== null ? rollingPts[activeIdx] : undefined;

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-bold text-white">
            Daily Focus Trend &amp; 7-Day Rolling Average
          </h2>
          <p className="text-xs text-slate-400">
            Bars = daily focus &bull; Cyan spline = 7d moving avg &bull; Amber ={" "}
            {formatDurationShort(dailyGoalMinutes)} daily goal
          </p>
        </div>

        <div className="flex items-center gap-1 self-start rounded-xl border border-white/[0.08] bg-[#090e1c] p-1 sm:self-center">
          {([14, 30] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setRange(days)}
              className={cn(
                "rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition-all cursor-pointer",
                range === days
                  ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-[0_0_12px_rgba(139,92,246,0.4)]"
                  : "text-slate-400 hover:text-white",
              )}
            >
              {days}D
            </button>
          ))}
        </div>
      </div>

      {/* Hover / Tap Telemetry Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2 text-xs">
        {activePoint ? (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono font-bold text-cyan-300">
                {activePoint.shortLabel}
              </span>
              <span className="text-slate-200">
                <strong className="font-mono text-white">
                  {formatDurationShort(activePoint.minutes)}
                </strong>{" "}
                focus
              </span>
              <span className="text-slate-300">
                <strong className="font-mono text-emerald-300">
                  {activePoint.sessionCount}
                </strong>{" "}
                {activePoint.sessionCount === 1 ? "session" : "sessions"}
              </span>
              {activePoint.topSubject && (
                <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                  Top: {activePoint.topSubject}
                </span>
              )}
            </div>
            <span className="font-mono text-[11px] text-cyan-200">
              7d Avg: {formatDurationShort(activePoint.rollingAvg7dMinutes)}
            </span>
          </>
        ) : (
          <span className="text-slate-400">Hover or tap any day</span>
        )}
      </div>

      <div className="relative mt-3 w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="h-[225px] w-full select-none overflow-hidden sm:h-[240px]"
          role="img"
          aria-label="Daily focus trend and 7-day rolling moving average chart"
        >
          <defs>
            <linearGradient id={`${uid}-bar`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(167,139,250,0.75)" />
              <stop offset="100%" stopColor="rgba(139,92,246,0.16)" />
            </linearGradient>
            <linearGradient id={`${uid}-line`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const yPos = padTop + plotH - frac * plotH;
            const minsVal = Math.round(frac * maxMinutes);
            return (
              <g key={frac}>
                <line
                  x1={padLeft}
                  y1={yPos}
                  x2={w - padRight}
                  y2={yPos}
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={yPos + 3}
                  textAnchor="end"
                  fill="rgba(148,163,184,0.75)"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {minsVal >= 60 ? `${(minsVal / 60).toFixed(1).replace(/\.0$/, "")}h` : `${minsVal}m`}
                </text>
              </g>
            );
          })}

          {/* Daily Goal Dashed Line */}
          <g>
            <line
              x1={padLeft}
              y1={goalY}
              x2={w - padRight}
              y2={goalY}
              stroke="rgba(251,191,36,0.5)"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text
              x={w - padRight - 2}
              y={goalY - 5}
              textAnchor="end"
              fill="rgba(251,191,36,0.9)"
              fontSize="9"
              fontFamily="monospace"
            >
              Goal {formatDurationShort(dailyGoalMinutes)}
            </text>
          </g>

          {/* Daily Study Bars */}
          {visiblePoints.map((pt, idx) => {
            const barH = (pt.minutes / maxMinutes) * plotH;
            const bx = padLeft + idx * stepX + (stepX - barWidth) / 2;
            const by = padTop + plotH - barH;
            return (
              <rect
                key={pt.dateKey}
                x={bx}
                y={pt.minutes > 0 ? by : padTop + plotH - 2}
                width={barWidth}
                height={pt.minutes > 0 ? Math.max(3, barH) : 2}
                rx="4"
                fill={
                  pt.minutes > 0
                    ? `url(#${uid}-bar)`
                    : "rgba(255,255,255,0.08)"
                }
                opacity={activeIdx === idx ? 1 : 0.68}
                className="transition-opacity duration-150"
              />
            );
          })}

          {/* 7-Day Rolling Moving Average Spline */}
          {splinePath && (
            <path
              d={splinePath}
              fill="none"
              stroke={`url(#${uid}-line)`}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          )}

          {/* Active Crosshair */}
          {activeCoord && (
            <g>
              <line
                x1={activeCoord.x}
                y1={padTop}
                x2={activeCoord.x}
                y2={padTop + plotH}
                stroke="rgba(34,211,238,0.45)"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r="6.5"
                fill="rgba(34,211,238,0.22)"
              />
              <circle
                cx={activeCoord.x}
                cy={activeCoord.y}
                r="3.8"
                fill="#22d3ee"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            </g>
          )}

          {/* X-Axis Labels */}
          {visiblePoints.map((pt, idx) => {
            const showLabel =
              idx === 0 ||
              idx === visiblePoints.length - 1 ||
              (range === 14 ? idx % 3 === 0 : idx % 5 === 0);
            if (!showLabel) return null;
            const lx = padLeft + idx * stepX + stepX / 2;
            return (
              <text
                key={`x-${pt.dateKey}`}
                x={lx}
                y={h - 10}
                textAnchor="middle"
                fill={
                  activeIdx === idx ? "#67e8f9" : "rgba(148,163,184,0.75)"
                }
                fontSize="9.5"
                fontFamily="monospace"
              >
                {pt.shortLabel}
              </text>
            );
          })}

          {/* Hit Targets */}
          {visiblePoints.map((pt, idx) => (
            <rect
              key={`hit-${pt.dateKey}`}
              x={padLeft + idx * stepX}
              y={padTop}
              width={stepX}
              height={plotH}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(idx)}
              onClick={() => setHoverIdx(idx)}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}

/* ============================================================================
   3. 30-Day Subject Focus Donut Chart
============================================================================ */
export function StudentSubjectDonutChart({
  items,
  totalMinutes30d,
}: {
  items: StudentSubjectFocusItem[];
  totalMinutes30d: number;
}) {
  const uid = useSafeSvgId("subject-donut");
  const [selectedIdx, setSelectedIdx] = React.useState<number | null>(null);

  const slices = React.useMemo(() => {
    const mapped = items
      .filter((i) => i.minutes > 0)
      .map((item, idx) => ({
        id: item.subjectName.toLowerCase(),
        label: item.subjectName,
        minutes: item.minutes,
        hexColor:
          COLOR_HEX[item.color] ??
          EXTRA_DONUT_HEX[idx % EXTRA_DONUT_HEX.length],
      }));

    if (mapped.length <= 5) return mapped;
    const top5 = mapped.slice(0, 5);
    const otherMins = mapped.slice(5).reduce((s, x) => s + x.minutes, 0);
    return [
      ...top5,
      {
        id: "other-subjects",
        label: "Other Subjects",
        minutes: otherMins,
        hexColor: "#64748b",
      },
    ];
  }, [items]);

  const r = 74;
  const c = 2 * Math.PI * r;
  let runningOffset = 0;

  const activeSlice =
    selectedIdx !== null && slices[selectedIdx] ? slices[selectedIdx] : null;
  const activePercent =
    activeSlice && totalMinutes30d > 0
      ? Math.round((activeSlice.minutes / totalMinutes30d) * 100)
      : 100;

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
        <div>
          <h2 className="text-sm font-bold text-white">
            30-Day Subject Focus Split
          </h2>
          <p className="text-xs text-slate-400">
            Hover or tap any slice to inspect time share
          </p>
        </div>
        <span className="font-mono text-xs font-semibold text-cyan-300">
          {formatDurationShort(totalMinutes30d)}
        </span>
      </div>

      {totalMinutes30d === 0 || slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <Clock className="h-8 w-8 text-slate-500" />
          <p className="mt-2.5 text-xs font-semibold text-slate-300">
            No study sessions logged in the past 30 days
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Subject breakdown lights up as soon as Focus blocks are recorded.
          </p>
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col items-center justify-between gap-4">
          <div className="relative flex h-44 w-44 items-center justify-center overflow-hidden">
            <svg
              viewBox="0 0 200 200"
              className="h-full w-full -rotate-90 overflow-hidden"
              role="img"
              aria-label="Student 30-day subject distribution donut chart"
            >
              <defs>
                <filter
                  id={`${uid}-glow`}
                  x="-25%"
                  y="-25%"
                  width="150%"
                  height="150%"
                >
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <circle
                cx="100"
                cy="100"
                r={r}
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="16"
              />

              {slices.map((slice, idx) => {
                const frac = slice.minutes / totalMinutes30d;
                const arcLen = frac * c;
                const gap = slices.length > 1 ? 5 : 0;
                const visibleLen = Math.max(2, arcLen - gap);
                const dashOffset = -runningOffset;
                runningOffset += arcLen;

                const isHovered = selectedIdx === idx;
                return (
                  <circle
                    key={slice.id}
                    cx="100"
                    cy="100"
                    r={r}
                    fill="none"
                    stroke={slice.hexColor}
                    strokeWidth={isHovered ? 20 : 16}
                    strokeLinecap="round"
                    strokeDasharray={`${visibleLen} ${c}`}
                    strokeDashoffset={dashOffset}
                    filter={isHovered ? `url(#${uid}-glow)` : undefined}
                    opacity={selectedIdx === null || isHovered ? 1 : 0.45}
                    className="cursor-pointer transition-all duration-300"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onMouseLeave={() => setSelectedIdx(null)}
                    onClick={() =>
                      setSelectedIdx((prev) => (prev === idx ? null : idx))
                    }
                  />
                );
              })}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              {activeSlice ? (
                <>
                  <span className="font-mono text-xl font-bold text-white">
                    {activePercent}%
                  </span>
                  <span className="mt-0.5 line-clamp-1 max-w-[105px] text-[10px] font-semibold text-cyan-200">
                    {activeSlice.label}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {formatDurationShort(activeSlice.minutes)}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-mono text-xl font-bold text-white">
                    {formatDurationShort(totalMinutes30d)}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    30d Focus
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="w-full space-y-1.5">
            {slices.map((slice, idx) => {
              const pct = Math.round((slice.minutes / totalMinutes30d) * 100);
              const active = selectedIdx === idx;
              return (
                <button
                  key={slice.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onMouseLeave={() => setSelectedIdx(null)}
                  onClick={() =>
                    setSelectedIdx((prev) => (prev === idx ? null : idx))
                  }
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-left text-xs transition-all cursor-pointer",
                    active
                      ? "border-cyan-400/45 bg-white/[0.07]"
                      : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.hexColor }}
                    />
                    <span className="truncate font-medium text-slate-200">
                      {slice.label}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-slate-300">
                    {formatDurationShort(slice.minutes)}{" "}
                    <span className="text-slate-500">({pct}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   4. Mon-Sun Weekday Bar Chart + Weekday vs Weekend Share
============================================================================ */
export function StudentWeekdayBarChart({
  days,
  weekdayVsWeekendShare,
}: {
  days: StudentWeekdayItem[];
  weekdayVsWeekendShare: InstituteStudentReportData["weekdayVsWeekendShare"];
}) {
  const uid = useSafeSvgId("weekday-bars");
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const maxMinutes = Math.max(60, ...days.map((d) => d.minutes));
  const totalMinutes = days.reduce((sum, d) => sum + d.minutes, 0);
  const activeDay = hoverIdx !== null ? days[hoverIdx] : null;

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.08] pb-3.5">
        <div>
          <h3 className="text-sm font-bold text-white">Weekly Rhythm (30d)</h3>
          <p className="text-[11px] text-slate-400">
            Mon&ndash;Sun study load distribution
          </p>
        </div>

        <span className="rounded-full border border-cyan-400/35 bg-cyan-500/12 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
          Wd {weekdayVsWeekendShare.weekdayPct}% &bull; We{" "}
          {weekdayVsWeekendShare.weekendPct}%
        </span>
      </div>

      <div className="mt-3 flex min-h-[26px] items-center justify-between text-[11px]">
        {activeDay ? (
          <span className="font-mono text-cyan-200">
            {activeDay.dayLabel}:{" "}
            <strong className="text-white">
              {formatDurationShort(activeDay.minutes)}
            </strong>{" "}
            ({activeDay.sessionCount} sessions)
          </span>
        ) : (
          <span className="text-slate-400">
            Total 30d: {formatDurationShort(totalMinutes)}
          </span>
        )}
      </div>

      <div className="mt-2 w-full overflow-hidden">
        <svg
          viewBox="0 0 320 140"
          className="h-[135px] w-full select-none overflow-hidden"
          role="img"
          aria-label="Monday to Sunday focus distribution bar chart"
        >
          <defs>
            <linearGradient id={`${uid}-wd`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="rgba(34,211,238,0.2)" />
            </linearGradient>
            <linearGradient id={`${uid}-we`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="100%" stopColor="rgba(139,92,246,0.22)" />
            </linearGradient>
          </defs>

          <line
            x1="10"
            y1="112"
            x2="310"
            y2="112"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
          />

          {days.map((d, idx) => {
            const slotW = 300 / 7;
            const bw = 24;
            const bx = 10 + idx * slotW + (slotW - bw) / 2;
            const bh = (d.minutes / maxMinutes) * 90;
            const by = 112 - bh;
            const isWeekend = d.dayIndex >= 5;
            const isHovered = hoverIdx === idx;

            return (
              <g
                key={d.dayLabel}
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() =>
                  setHoverIdx((prev) => (prev === idx ? null : idx))
                }
              >
                <rect
                  x={10 + idx * slotW}
                  y="10"
                  width={slotW}
                  height="115"
                  fill="transparent"
                />
                <rect
                  x={bx}
                  y={d.minutes > 0 ? by : 109}
                  width={bw}
                  height={d.minutes > 0 ? Math.max(4, bh) : 3}
                  rx="6"
                  fill={
                    d.minutes > 0
                      ? isWeekend
                        ? `url(#${uid}-we)`
                        : `url(#${uid}-wd)`
                      : "rgba(255,255,255,0.08)"
                  }
                  opacity={hoverIdx === null || isHovered ? 1 : 0.45}
                />
                <text
                  x={bx + bw / 2}
                  y="129"
                  textAnchor="middle"
                  fill={isHovered ? "#67e8f9" : "rgba(148,163,184,0.85)"}
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {d.dayLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/* ============================================================================
   5. IST Study Clock Bars + Derived Chronotype Pill
============================================================================ */
export function StudentClockBars({
  slots,
  chronotypeLabel,
}: {
  slots: StudentTimeSlotItem[];
  chronotypeLabel: string;
}) {
  const BAR_CLASS: Record<SubjectColor, string> = {
    amber: "from-amber-400 to-orange-400",
    cyan: "from-cyan-400 to-sky-400",
    violet: "from-violet-500 to-purple-400",
    emerald: "from-emerald-400 to-teal-400",
    rose: "from-rose-400 to-pink-400",
    blue: "from-blue-400 to-indigo-400",
  };

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.08] pb-3.5">
        <div>
          <h3 className="text-sm font-bold text-white">IST Study Clock (30d)</h3>
          <p className="text-[11px] text-slate-400">
            Preferred daily focus hours
          </p>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
          <Sparkles className="h-3 w-3 text-cyan-300" />
          {chronotypeLabel}
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {slots.map((slot) => (
          <div key={slot.slotKey} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-200">
                {slot.label}
              </span>
              <span className="shrink-0 font-mono text-[11px] text-slate-300">
                {formatDurationShort(slot.minutes)} ({slot.percentage}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
              <div
                className={cn(
                  "h-full rounded-full bg-gradient-to-r transition-all duration-500",
                  BAR_CLASS[slot.color],
                )}
                style={{
                  width: slot.minutes > 0 ? `${Math.max(4, slot.percentage)}%` : "0%",
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
   6. Focus Session Depth Card (Fragmented / Pomodoro / Deep Work)
============================================================================ */
export function StudentFocusDepthCard({
  quality,
}: {
  quality: InstituteStudentReportData["sessionQuality30d"];
}) {
  const total = Math.max(1, quality.totalSessions);
  const fragPct =
    quality.totalSessions > 0
      ? Math.round((quality.fragmentedCount / total) * 100)
      : 0;
  const pomoPct =
    quality.totalSessions > 0
      ? Math.round((quality.pomodoroCount / total) * 100)
      : 0;
  const deepPct =
    quality.totalSessions > 0 ? Math.max(0, 100 - fragPct - pomoPct) : 0;

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-start justify-between gap-2 border-b border-white/[0.08] pb-3.5">
        <div>
          <h3 className="text-sm font-bold text-white">Focus Depth Quality</h3>
          <p className="text-[11px] text-slate-400">
            Session stamina &amp; deep-work blocks
          </p>
        </div>
        <Layers className="h-4 w-4 shrink-0 text-emerald-300" />
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            {quality.fragmentedCount > 0 && (
              <div
                style={{ width: `${fragPct}%` }}
                className="h-full bg-rose-400 transition-all duration-500"
                title={`Fragmented (<20m): ${quality.fragmentedCount}`}
              />
            )}
            {quality.pomodoroCount > 0 && (
              <div
                style={{ width: `${pomoPct}%` }}
                className="h-full bg-cyan-400 transition-all duration-500"
                title={`Pomodoro (20–49m): ${quality.pomodoroCount}`}
              />
            )}
            {quality.deepWorkCount > 0 && (
              <div
                style={{ width: `${deepPct}%` }}
                className="h-full bg-emerald-400 transition-all duration-500"
                title={`Deep Focus (50m+): ${quality.deepWorkCount}`}
              />
            )}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-rose-400/25 bg-rose-500/[0.08] px-2 py-2">
              <p className="font-mono text-sm font-bold text-rose-200">
                {quality.fragmentedCount}
              </p>
              <p className="text-[9.5px] text-slate-400">&lt;20m Short</p>
            </div>
            <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/[0.08] px-2 py-2">
              <p className="font-mono text-sm font-bold text-cyan-200">
                {quality.pomodoroCount}
              </p>
              <p className="text-[9.5px] text-slate-400">20–49m Flow</p>
            </div>
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.08] px-2 py-2">
              <p className="font-mono text-sm font-bold text-emerald-200">
                {quality.deepWorkCount}
              </p>
              <p className="text-[9.5px] text-slate-400">50m+ Deep</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 border-t border-white/[0.07] pt-3">
          <div className="glass-subcard rounded-xl px-3 py-2">
            <p className="text-[10px] text-slate-400">Avg Session</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-white">
              {quality.avgSessionMinutes}m
            </p>
          </div>
          <div className="glass-subcard rounded-xl px-3 py-2">
            <p className="text-[10px] text-slate-400">Longest Deep Block</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-cyan-300">
              {formatDurationShort(quality.longestSessionMinutes)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   7. Chronological Test Readiness Trajectory Chart
============================================================================ */
export function StudentTestTrajectoryChart({
  series,
}: {
  series: StudentTestSeriesPoint[];
}) {
  const uid = useSafeSvgId("test-traj");
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < series.length
      ? hoverIdx
      : series.length > 0
        ? series.length - 1
        : null;

  const w = 640;
  const h = 195;
  const padLeft = 38;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 34;
  const plotW = w - padLeft - padRight;
  const plotH = h - padTop - padBottom;

  const pts = series.map((pt, idx) => {
    const x =
      series.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (series.length - 1)) * plotW;
    const y = padTop + plotH - (pt.readinessPercent / 100) * plotH;
    return { x, y };
  });

  const linePath = pts.length >= 2 ? buildSmoothSvgPath(pts) : "";
  const areaPath =
    pts.length >= 2
      ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : "";

  const activeTest = activeIdx !== null ? series[activeIdx] : undefined;
  const thresholdY = padTop + plotH - 0.5 * plotH;

  if (series.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.02] py-10 text-center">
        <GraduationCap className="h-8 w-8 text-slate-500" />
        <p className="mt-2 text-xs font-semibold text-slate-300">
          No coaching tests assigned to track trajectory yet
        </p>
        <p className="mt-1 text-[11px] text-slate-500">
          Syllabus readiness progression will plot chronologically once tests are pushed.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2 text-xs">
        {activeTest ? (
          <>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                {activeTest.subjectName}
              </span>
              <span className="font-bold text-white">{activeTest.title}</span>
              {activeTest.examDate && (
                <span className="font-mono text-[11px] text-slate-400">
                  {activeTest.examDate}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5 font-mono text-[11px]">
              <span
                className={cn(
                  "font-bold",
                  activeTest.readinessPercent < 50
                    ? "text-rose-300"
                    : activeTest.readinessPercent >= 75
                      ? "text-emerald-300"
                      : "text-cyan-300",
                )}
              >
                {activeTest.readinessPercent}% Ready
              </span>
              <span className="text-slate-400">
                ({activeTest.chaptersDone}/{activeTest.chaptersTotal} chapters)
              </span>
            </div>
          </>
        ) : (
          <span className="text-slate-400">Select a test point</span>
        )}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="h-[190px] w-full select-none overflow-hidden"
          role="img"
          aria-label="Test readiness progression chart"
        >
          <defs>
            <linearGradient id={`${uid}-area`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(52,211,153,0.34)" />
              <stop offset="100%" stopColor="rgba(34,211,238,0)" />
            </linearGradient>
            <linearGradient id={`${uid}-stroke`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8b5cf6" />
              <stop offset="50%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>

          {[0, 25, 50, 75, 100].map((val) => {
            const yPos = padTop + plotH - (val / 100) * plotH;
            return (
              <g key={val}>
                <line
                  x1={padLeft}
                  y1={yPos}
                  x2={w - padRight}
                  y2={yPos}
                  stroke={
                    val === 50
                      ? "rgba(251,191,36,0.35)"
                      : "rgba(255,255,255,0.06)"
                  }
                  strokeDasharray={val === 50 ? "4 4" : undefined}
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={yPos + 3}
                  textAnchor="end"
                  fill="rgba(148,163,184,0.75)"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {val}%
                </text>
              </g>
            );
          })}

          <text
            x={w - padRight - 2}
            y={thresholdY - 4}
            textAnchor="end"
            fill="rgba(251,191,36,0.8)"
            fontSize="8.5"
            fontFamily="monospace"
          >
            50% Benchmark
          </text>

          {areaPath && <path d={areaPath} fill={`url(#${uid}-area)`} />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={`url(#${uid}-stroke)`}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          )}

          {pts.map((pt, idx) => {
            const item = series[idx];
            const active = activeIdx === idx;
            const nodeColor =
              item.readinessPercent < 50
                ? "#fb7185"
                : item.readinessPercent >= 75
                  ? "#34d399"
                  : "#22d3ee";

            return (
              <g
                key={item.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 10 : 7}
                  fill={active ? "rgba(34,211,238,0.22)" : "transparent"}
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 5.2 : 4}
                  fill={nodeColor}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
                <text
                  x={pt.x}
                  y={h - 10}
                  textAnchor="middle"
                  fill={active ? "#67e8f9" : "rgba(148,163,184,0.78)"}
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {item.examDate ? item.examDate.slice(5) : `#${idx + 1}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
