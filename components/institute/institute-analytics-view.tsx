"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CalendarRange,
  Check,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Crown,
  Download,
  Filter,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Send,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast-provider";
import { sendPersonalStudentPushAction } from "@/lib/actions/institute-student-actions";
import { nudgeAllAtRiskStudentsAction } from "@/lib/actions/institute-dashboard-actions";
import { AnimatedNumber } from "@/components/institute/command-center-charts";
import type {
  AnalyticsSubjectMeta,
  InstituteAnalyticsData,
} from "@/lib/queries/institute-analytics";
import type { SubjectColor } from "@/types";

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const MAX_INLINE_BATCH_PILLS = 5;
const QUICK_PILL_COUNT_WHEN_MANY = 3;
const DEFAULT_VISIBLE_BATCH_CARDS = 3;

const COLOR_HEX: Record<SubjectColor, string> = {
  violet: "#8b5cf6",
  cyan: "#22d3ee",
  emerald: "#10b981",
  amber: "#fbbf24",
  rose: "#fb7185",
  blue: "#38bdf8",
};

const BADGE_BY_COLOR: Record<SubjectColor, string> = {
  violet: "border-violet-400/35 bg-violet-500/15 text-violet-200",
  cyan: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
  emerald: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
  amber: "border-amber-400/35 bg-amber-500/15 text-amber-200",
  rose: "border-rose-400/35 bg-rose-500/15 text-rose-200",
  blue: "border-blue-400/35 bg-blue-500/15 text-blue-200",
};

const BAR_GRADIENT_BY_COLOR: Record<SubjectColor, string> = {
  violet: "from-violet-500 to-purple-400",
  cyan: "from-cyan-400 to-sky-400",
  emerald: "from-emerald-400 to-teal-400",
  amber: "from-amber-400 to-orange-400",
  rose: "from-rose-400 to-pink-400",
  blue: "from-blue-400 to-indigo-400",
};

type LeaderboardSortKey = "needs_boost" | "focus7d" | "focus30d" | "homework";

function formatHoursShort(minutes: number): string {
  if (minutes <= 0) return "0h";
  return `${(minutes / 60).toFixed(1)}h`;
}

function getRankBadgeStyle(rank: number): string {
  if (rank === 1) {
    return "border-amber-300/60 bg-gradient-to-br from-amber-400/30 to-yellow-500/20 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.4)]";
  }
  if (rank === 2) {
    return "border-cyan-300/55 bg-gradient-to-br from-cyan-400/25 to-sky-500/20 text-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.35)]";
  }
  if (rank === 3) {
    return "border-violet-300/55 bg-gradient-to-br from-violet-400/25 to-fuchsia-500/20 text-violet-200 shadow-[0_0_14px_rgba(139,92,246,0.35)]";
  }
  return "border-white/15 bg-white/[0.05] text-slate-300";
}

function MiniCircularGauge({
  percent,
  valueText,
  label,
  strokeColor,
}: {
  percent: number | null;
  valueText: string;
  label: string;
  strokeColor: string;
}) {
  const clamped =
    percent === null ? 0 : Math.max(0, Math.min(100, Math.round(percent)));
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <svg
          viewBox="0 0 60 60"
          className="h-full w-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="5"
          />
          <motion.circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.85, ease: SMOOTH_EASE }}
          />
        </svg>
        <span className="absolute font-mono text-xs font-bold text-white tabular-nums">
          {valueText}
        </span>
      </div>
      <span className="mt-1.5 text-[11px] font-medium text-slate-400">
        {label}
      </span>
    </div>
  );
}

export function InstituteAnalyticsView({
  data,
}: {
  data: InstituteAnalyticsData;
}) {
  const { showToast } = useToast();

  // Top Batch Filter + Scalable Searchable Dropdown State
  const [selectedBatchId, setSelectedBatchId] = React.useState<string>("all");
  const [isBatchDropdownOpen, setIsBatchDropdownOpen] = React.useState(false);
  const [batchDropdownSearch, setBatchDropdownSearch] = React.useState("");
  const batchDropdownRef = React.useRef<HTMLDivElement | null>(null);

  // Batch Performance Card Search & Expansion State (prevents 80-card endless scroll)
  const [batchCardSearch, setBatchCardSearch] = React.useState("");
  const [showAllBatches, setShowAllBatches] = React.useState(false);

  // Subject Donut & Drill-Down Modal State
  const [selectedSliceIdx, setSelectedSliceIdx] = React.useState<number | null>(
    null,
  );
  const [drilldownSubject, setDrilldownSubject] =
    React.useState<AnalyticsSubjectMeta | null>(null);

  // Student Leaderboard State
  const [sortBy, setSortBy] = React.useState<LeaderboardSortKey>("needs_boost");
  const [searchQuery, setSearchQuery] = React.useState("");
  const deferredSearchQuery = React.useDeferredValue(searchQuery);
  const deferredBatchDropdownSearch =
    React.useDeferredValue(batchDropdownSearch);

  // Push Nudge Action State
  const [nudgingStudentId, setNudgingStudentId] = React.useState<string | null>(
    null,
  );
  const [nudgedStudentIds, setNudgedStudentIds] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [isBulkNudgingSubject, setIsBulkNudgingSubject] = React.useState(false);

  // Close dropdown on outside click & Escape key
  React.useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        batchDropdownRef.current &&
        !batchDropdownRef.current.contains(e.target as Node)
      ) {
        setIsBatchDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsBatchDropdownOpen(false);
        setDrilldownSubject(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const activeBatch = React.useMemo(
    () =>
      selectedBatchId === "all"
        ? null
        : data.batches.find((b) => b.id === selectedBatchId) ?? null,
    [data.batches, selectedBatchId],
  );

  // Quick pills shown in the top bar (all if <= 5, otherwise top 3 + active batch if outside top 3)
  const quickBarBatches = React.useMemo(() => {
    if (data.batches.length <= MAX_INLINE_BATCH_PILLS) {
      return data.batches;
    }
    const topSlice = data.batches.slice(0, QUICK_PILL_COUNT_WHEN_MANY);
    if (
      activeBatch &&
      !topSlice.some((b) => b.id === activeBatch.id)
    ) {
      return [...topSlice, activeBatch];
    }
    return topSlice;
  }, [data.batches, activeBatch]);

  // Filtered batches inside the 80+ batch dropdown
  const dropdownFilteredBatches = React.useMemo(() => {
    const q = deferredBatchDropdownSearch.trim().toLowerCase();
    if (!q) return data.batches;
    return data.batches.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.subjectName.toLowerCase().includes(q),
    );
  }, [data.batches, deferredBatchDropdownSearch]);

  // Scope students by active batch filter
  const scopedStudents = React.useMemo(() => {
    if (selectedBatchId === "all") return data.leaderboard;
    return data.leaderboard.filter((st) =>
      st.batchIds.includes(selectedBatchId),
    );
  }, [data.leaderboard, selectedBatchId]);

  // Scoped 4 Top KPIs
  const scopedKpis = React.useMemo(() => {
    if (selectedBatchId === "all") return data.kpis;

    const totalCount = scopedStudents.length;
    let totalMins30d = 0;
    let active7d = 0;
    let hwDone = 0;
    let hwTotal = 0;
    let testSum = 0;
    let testCount = 0;

    for (const st of scopedStudents) {
      totalMins30d += st.focusMinutes30d;
      if (st.focusMinutes7d > 0) active7d += 1;
      hwDone += st.homeworkDoneCount;
      hwTotal += st.homeworkTotalCount;
      testSum += st.testReadinessSum;
      testCount += st.testCount;
    }

    return {
      totalFocusHours30d: Number((totalMins30d / 60).toFixed(1)),
      activeLearners7dCount: active7d,
      totalStudentsCount: totalCount,
      activeLearnerRatioPercent:
        totalCount > 0 ? Math.round((active7d / totalCount) * 100) : 0,
      overallHomeworkRate:
        hwTotal > 0 ? Math.round((hwDone / hwTotal) * 100) : null,
      overallTestReadiness:
        testCount > 0 ? Math.round(testSum / testCount) : null,
    };
  }, [selectedBatchId, data.kpis, scopedStudents]);

  // Scoped Subject Distribution & Neglect Detector
  const { scopedSubjects, lowestSubjectItem, totalSubjectHours } =
    React.useMemo(() => {
      const aggMap = new Map<
        string,
        { subjectName: string; color: SubjectColor; minutes: number }
      >();

      if (activeBatch) {
        const key = activeBatch.subjectName.trim().toLowerCase();
        const catalogHit = data.subjectCatalog.find(
          (c) => c.normalizedKey === key,
        );
        aggMap.set(key, {
          subjectName: catalogHit?.subjectName ?? activeBatch.subjectName,
          color: catalogHit?.color ?? activeBatch.color,
          minutes: 0,
        });
      }

      let grandTotalMins = 0;
      for (const st of scopedStudents) {
        for (const [normKey, mins] of Object.entries(st.subjectMinutes30d)) {
          if (mins <= 0) continue;
          grandTotalMins += mins;
          const meta = data.subjectCatalog.find(
            (c) => c.normalizedKey === normKey,
          );
          const prev = aggMap.get(normKey);
          if (prev) {
            prev.minutes += mins;
          } else {
            aggMap.set(normKey, {
              subjectName: meta?.subjectName ?? normKey,
              color: meta?.color ?? "violet",
              minutes: mins,
            });
          }
        }
      }

      const list = Array.from(aggMap.entries())
        .map(([normalizedKey, val]) => ({
          normalizedKey,
          subjectName: val.subjectName,
          color: val.color,
          minutes: val.minutes,
          hours: Number((val.minutes / 60).toFixed(1)),
          percentage:
            grandTotalMins > 0
              ? Math.round((val.minutes / grandTotalMins) * 100)
              : 0,
        }))
        .sort((a, b) => b.minutes - a.minutes);

      const academic = list.filter((s) => s.normalizedKey !== "general study");
      const lowestCandidate =
        academic.length > 0
          ? academic[academic.length - 1]
          : list[list.length - 1];

      const hasNeglect =
        (list.length > 1 && Boolean(lowestCandidate)) ||
        (list.length === 1 && list[0].minutes === 0);

      const neglected = hasNeglect ? lowestCandidate ?? null : null;

      return {
        scopedSubjects: list.map((item) => ({
          ...item,
          isNeedsFocus:
            neglected !== null &&
            item.normalizedKey === neglected.normalizedKey,
        })),
        lowestSubjectItem: neglected,
        totalSubjectHours: Number((grandTotalMins / 60).toFixed(1)),
      };
    }, [scopedStudents, activeBatch, data.subjectCatalog]);

  // Subject Drill-Down Student List (sorted lowest hours in that subject FIRST)
  const drilldownStudents = React.useMemo(() => {
    if (!drilldownSubject) return [];
    return scopedStudents
      .map((st) => {
        const subjectMins =
          st.subjectMinutes30d[drilldownSubject.normalizedKey] ?? 0;
        return {
          ...st,
          subjectMinutes: subjectMins,
          subjectHours: Number((subjectMins / 60).toFixed(1)),
        };
      })
      .sort((a, b) => {
        if (a.subjectMinutes !== b.subjectMinutes) {
          return a.subjectMinutes - b.subjectMinutes;
        }
        return a.focusMinutes7d - b.focusMinutes7d;
      });
  }, [drilldownSubject, scopedStudents]);

  const drilldownZeroCount = React.useMemo(
    () => drilldownStudents.filter((s) => s.subjectMinutes === 0).length,
    [drilldownStudents],
  );

  const drilldownTotalHours = React.useMemo(
    () =>
      Number(
        (
          drilldownStudents.reduce((sum, s) => sum + s.subjectMinutes, 0) / 60
        ).toFixed(1),
      ),
    [drilldownStudents],
  );

  // Student Leaderboard Sorting ("Needs Boost" puts weakest/inactive students at the top)
  const sortedLeaderboard = React.useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    const filtered = q
      ? scopedStudents.filter(
          (row) =>
            row.fullName.toLowerCase().includes(q) ||
            (row.rollNo && row.rollNo.toLowerCase().includes(q)) ||
            (row.className && row.className.toLowerCase().includes(q)),
        )
      : [...scopedStudents];

    return filtered.sort((a, b) => {
      if (sortBy === "needs_boost") {
        const aRisk =
          (a.focusMinutes7d === 0 ? 10 : a.focusMinutes7d < 60 ? 6 : 0) +
          a.homeworkOverdueCount * 4 +
          a.homeworkPendingCount * 2 +
          (a.testCount > 0 && a.avgReadiness !== null && a.avgReadiness < 50
            ? 3
            : 0);
        const bRisk =
          (b.focusMinutes7d === 0 ? 10 : b.focusMinutes7d < 60 ? 6 : 0) +
          b.homeworkOverdueCount * 4 +
          b.homeworkPendingCount * 2 +
          (b.testCount > 0 && b.avgReadiness !== null && b.avgReadiness < 50
            ? 3
            : 0);
        if (bRisk !== aRisk) return bRisk - aRisk;
        return a.focusMinutes7d - b.focusMinutes7d;
      }
      if (sortBy === "focus30d") return b.focusMinutes30d - a.focusMinutes30d;
      if (sortBy === "homework") {
        return (b.homeworkRate ?? -1) - (a.homeworkRate ?? -1);
      }
      return b.focusMinutes7d - a.focusMinutes7d;
    });
  }, [scopedStudents, searchQuery, sortBy]);

  const maxLeaderboardMinutes7d = React.useMemo(
    () => Math.max(420, ...scopedStudents.map((r) => r.focusMinutes7d)),
    [scopedStudents],
  );

  // Batch Performance Cards (Scoped + Searchable + Capped at 3 unless expanded)
  const filteredBatchCards = React.useMemo(() => {
    const base =
      selectedBatchId === "all"
        ? data.batchComparison
        : data.batchComparison.filter((b) => b.batchId === selectedBatchId);

    const q = batchCardSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (b) =>
        b.batchName.toLowerCase().includes(q) ||
        b.subjectName.toLowerCase().includes(q),
    );
  }, [data.batchComparison, selectedBatchId, batchCardSearch]);

  const displayedBatchCards = React.useMemo(() => {
    if (showAllBatches || batchCardSearch.trim().length > 0) {
      return filteredBatchCards;
    }
    return filteredBatchCards.slice(0, DEFAULT_VISIBLE_BATCH_CARDS);
  }, [filteredBatchCards, showAllBatches, batchCardSearch]);

  const donutR = 56;
  const donutC = 2 * Math.PI * donutR;
  const activeSlice =
    selectedSliceIdx !== null && scopedSubjects[selectedSliceIdx]
      ? scopedSubjects[selectedSliceIdx]
      : null;

  const handleExportCsv = () => {
    try {
      const scopeTitle = activeBatch ? activeBatch.name : "All Batches";
      const lines: string[] = [];
      lines.push(
        `"${data.institute.name.replace(/"/g, '""')} - Analytics (${scopeTitle.replace(/"/g, '""')})"`,
      );
      lines.push("");
      lines.push(
        '"Student Name","Roll No","Class","7d Hours","30d Hours","Homework %","Pending Tasks","Readiness %"',
      );
      for (const r of sortedLeaderboard) {
        lines.push(
          `"${r.fullName.replace(/"/g, '""')}","${r.rollNo ?? ""}","${r.className ?? ""}",${(r.focusMinutes7d / 60).toFixed(1)},${(r.focusMinutes30d / 60).toFixed(1)},${r.homeworkRate !== null ? r.homeworkRate : "N/A"},${r.homeworkPendingCount},${r.avgReadiness !== null ? r.avgReadiness : "N/A"}`,
        );
      }

      const blob = new Blob([lines.join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${data.institute.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${scopeTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-analytics.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Analytics CSV exported!", "success");
    } catch {
      showToast("Unable to export CSV report.", "error");
    }
  };

  const handleNudgeStudent = async (
    e: React.MouseEvent,
    studentId: string,
    fullName: string,
    subjectName?: string,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (nudgingStudentId || nudgedStudentIds.has(studentId)) return;

    setNudgingStudentId(studentId);
    try {
      const res = await sendPersonalStudentPushAction({
        studentId,
        title: subjectName
          ? `${subjectName} Focus Check-In • ${data.institute.name}`
          : `Study Check-In • ${data.institute.name}`,
        message: subjectName
          ? `Hi ${fullName}, your teacher noticed low self-study hours in ${subjectName}. Log a 30-min ${subjectName} focus session today!`
          : `Hi ${fullName}, log at least 30 mins on your StudyOS Focus timer today to boost your batch consistency!`,
      });
      if (res.success) {
        setNudgedStudentIds((prev) => new Set(prev).add(studentId));
        showToast(res.message ?? `Reminder sent to ${fullName}!`, "success");
      } else {
        showToast(res.error ?? "Unable to send reminder.", "error");
      }
    } catch {
      showToast("Network error while sending push reminder.", "error");
    } finally {
      setNudgingStudentId(null);
    }
  };

  const handleBulkNudgeSubject = async () => {
    if (!drilldownSubject || isBulkNudgingSubject) return;
    const laggingIds = drilldownStudents
      .filter((s) => s.subjectMinutes < 60 && !nudgedStudentIds.has(s.studentId))
      .map((s) => s.studentId);

    if (laggingIds.length === 0) {
      showToast("All lagging students have already been nudged!", "success");
      return;
    }

    setIsBulkNudgingSubject(true);
    try {
      const res = await nudgeAllAtRiskStudentsAction({
        studentIds: laggingIds,
      });
      if (res.success) {
        setNudgedStudentIds((prev) => {
          const next = new Set(prev);
          for (const id of laggingIds) next.add(id);
          return next;
        });
        showToast(
          `Sent ${drilldownSubject.subjectName} reminder to ${laggingIds.length} student(s)!`,
          "success",
        );
      } else {
        showToast(res.error ?? "Unable to send bulk reminder.", "error");
      }
    } catch {
      showToast("Network error while sending reminders.", "error");
    } finally {
      setIsBulkNudgingSubject(false);
    }
  };

  let runningOffset = 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="w-full max-w-full pb-28 lg:pb-8 space-y-5 sm:space-y-6">
        {/* Header Row */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: SMOOTH_EASE }}
          className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Batch Intelligence &amp; Analytics
              </h1>
              <span className="inline-flex items-center rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">
                30D Telemetry
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Filter by batch, inspect neglected subjects &amp; spot students who
              need support across {data.institute.name}.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
            <button
              type="button"
              onClick={handleExportCsv}
              className="glass-subcard inline-flex min-h-[38px] touch-manipulation items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-violet-300" />
              <span>Export CSV</span>
            </button>

            <Link
              href="/institute/students"
              className="inline-flex min-h-[38px] touch-manipulation items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/25"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Students Directory</span>
            </Link>
          </div>
        </motion.div>

        {/* SCALABLE BATCH FILTER BAR (Clean Pills for <=5 Batches, Searchable Dropdown for 80+ Batches) */}
        {data.batches.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {/* All Batches Pill */}
            <button
              type="button"
              onClick={() => {
                setSelectedBatchId("all");
                setIsBatchDropdownOpen(false);
              }}
              className={cn(
                "relative min-h-[34px] shrink-0 whitespace-nowrap touch-manipulation rounded-xl px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                selectedBatchId === "all"
                  ? "text-white"
                  : "glass-subcard text-slate-400 hover:text-white",
              )}
            >
              {selectedBatchId === "all" && (
                <motion.span
                  layoutId="analytics-batch-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl border border-violet-400/50 bg-violet-600/35"
                />
              )}
              <span className="relative z-10">
                All Batches ({data.leaderboard.length})
              </span>
            </button>

            {/* Quick Pills (Top 3 when >5 batches, or all when <=5) */}
            {quickBarBatches.map((b) => {
              const active = selectedBatchId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBatchId(b.id);
                    setIsBatchDropdownOpen(false);
                  }}
                  className={cn(
                    "relative min-h-[34px] shrink-0 whitespace-nowrap touch-manipulation rounded-xl px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    active
                      ? "text-white"
                      : "glass-subcard text-slate-400 hover:text-white",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="analytics-batch-pill"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl border border-violet-400/50 bg-violet-600/35"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: COLOR_HEX[b.color] }}
                    />
                    <span className="max-w-[140px] truncate">{b.name}</span>
                    <span className="font-mono text-[10px] opacity-80">
                      ({b.enrolledStudentIds.length})
                    </span>
                  </span>
                </button>
              );
            })}

            {/* Searchable Dropdown Selector when Institute has >5 Batches (Handles 80+ Batches Effortlessly) */}
            {data.batches.length > MAX_INLINE_BATCH_PILLS && (
              <div ref={batchDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsBatchDropdownOpen((prev) => !prev)}
                  className={cn(
                    "glass-subcard inline-flex min-h-[34px] shrink-0 whitespace-nowrap touch-manipulation items-center gap-1.5 rounded-xl px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    isBatchDropdownOpen
                      ? "border-violet-400/60 text-white"
                      : "text-cyan-200 hover:border-violet-400/50 hover:text-white",
                  )}
                >
                  <Filter className="h-3.5 w-3.5 text-cyan-300" />
                  <span>All {data.batches.length} Batches</span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-200",
                      isBatchDropdownOpen && "rotate-180",
                    )}
                  />
                </button>

                <AnimatePresence>
                  {isBatchDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.18, ease: SMOOTH_EASE }}
                      className="absolute left-0 top-full z-40 mt-2 w-72 sm:w-80 rounded-2xl border border-white/[0.12] bg-[#0e152d]/95 p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.75)] backdrop-blur-2xl"
                    >
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          autoFocus
                          value={batchDropdownSearch}
                          onChange={(e) =>
                            setBatchDropdownSearch(e.target.value)
                          }
                          placeholder={`Search ${data.batches.length} batches or subjects...`}
                          className="h-8.5 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] pl-8.5 pr-7 text-xs text-white placeholder:text-slate-500 focus:border-violet-400/60 focus:outline-none"
                        />
                        {batchDropdownSearch && (
                          <button
                            type="button"
                            onClick={() => setBatchDropdownSearch("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      <div className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBatchId("all");
                            setIsBatchDropdownOpen(false);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                            selectedBatchId === "all"
                              ? "bg-violet-600/30 font-semibold text-white"
                              : "text-slate-300 hover:bg-white/[0.06] hover:text-white",
                          )}
                        >
                          <span>All Batches</span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {data.leaderboard.length} students
                          </span>
                        </button>

                        {dropdownFilteredBatches.length === 0 ? (
                          <p className="py-6 text-center text-xs text-slate-400">
                            No batches match &ldquo;{batchDropdownSearch}&rdquo;
                          </p>
                        ) : (
                          dropdownFilteredBatches.map((b) => {
                            const isSelected = selectedBatchId === b.id;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => {
                                  setSelectedBatchId(b.id);
                                  setIsBatchDropdownOpen(false);
                                }}
                                className={cn(
                                  "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                                  isSelected
                                    ? "bg-violet-600/30 font-semibold text-white"
                                    : "text-slate-300 hover:bg-white/[0.06] hover:text-white",
                                )}
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <span
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{
                                      backgroundColor: COLOR_HEX[b.color],
                                    }}
                                  />
                                  <span className="truncate">{b.name}</span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-slate-300">
                                    {b.subjectName}
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {b.enrolledStudentIds.length}
                                  </span>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        )}

        {/* ROW 1: 4 Student-Dashboard-Matched KPI Cards */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05, ease: SMOOTH_EASE }}
            className="glass-card rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">
                30-Day Study Hours
              </span>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/15 text-cyan-300">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2.5 text-2xl font-bold text-white tabular-nums">
              <AnimatedNumber
                value={scopedKpis.totalFocusHours30d}
                decimals={1}
                suffix="h"
              />
            </p>
            <p className="mt-2 text-xs font-medium text-cyan-300">
              {activeBatch
                ? `Verified focus in ${activeBatch.name}`
                : "Combined verified Focus timer hours"}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1, ease: SMOOTH_EASE }}
            className="glass-card rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">
                7-Day Active Learners
              </span>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2.5 text-2xl font-bold text-white tabular-nums">
              <AnimatedNumber value={scopedKpis.activeLearners7dCount} />/
              {scopedKpis.totalStudentsCount}{" "}
              <span className="text-sm font-semibold text-violet-300">
                (
                <AnimatedNumber
                  value={scopedKpis.activeLearnerRatioPercent}
                  suffix="%"
                />
                )
              </span>
            </p>
            <p className="mt-2 text-xs font-medium text-violet-300">
              Logged focus sessions in past 7 days
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.15, ease: SMOOTH_EASE }}
            className="glass-card rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">
                Homework Completion
              </span>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/15 text-emerald-300">
                <ClipboardCheck className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2.5 text-2xl font-bold text-white tabular-nums">
              {scopedKpis.overallHomeworkRate !== null ? (
                <AnimatedNumber value={scopedKpis.overallHomeworkRate} suffix="%" />
              ) : (
                <span>—</span>
              )}
            </p>
            <p className="mt-2 text-xs font-medium text-emerald-300">
              {scopedKpis.overallHomeworkRate !== null
                ? "Across institute tasks & daily routines"
                : "No homework assigned yet"}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.2, ease: SMOOTH_EASE }}
            className="glass-card rounded-2xl p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-400">
                Avg Syllabus Readiness
              </span>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-500/15 text-amber-300">
                <GraduationCap className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2.5 text-2xl font-bold text-white tabular-nums">
              {scopedKpis.overallTestReadiness !== null ? (
                <AnimatedNumber
                  value={scopedKpis.overallTestReadiness}
                  suffix="%"
                />
              ) : (
                <span>—</span>
              )}
            </p>
            <p className="mt-2 text-xs font-medium text-amber-300">
              {scopedKpis.overallTestReadiness !== null
                ? "Live chapter checklist progress"
                : "No tests scheduled yet"}
            </p>
          </motion.div>
        </div>

        {/* ROW 2: Subject Breakdown Bars (7 Cols) + Rounded-Cap Subject Mix Donut (5 Cols) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Left (7 Cols): Clickable Subject Bars + Actionable Neglect Detector */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.16, ease: SMOOTH_EASE }}
            className="glass-card flex flex-col justify-between rounded-3xl p-4 sm:p-6 lg:col-span-7"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-cyan-300" />
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Subject Effort Breakdown (30d)
                    </h2>
                    <p className="text-xs text-slate-400">
                      Click any subject to see which students logged 0h or low
                      hours
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                  {totalSubjectHours}h total
                </span>
              </div>

              {lowestSubjectItem && (
                <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/[0.08] px-4 py-3 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-2.5 text-xs">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <span className="font-bold text-amber-200">
                        Neglect Detector: {lowestSubjectItem.subjectName}
                      </span>
                      <span className="ml-1.5 text-amber-100/80">
                        — lowest self-study hours in{" "}
                        {activeBatch ? activeBatch.name : "30d"}.
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDrilldownSubject({
                          normalizedKey: lowestSubjectItem.normalizedKey,
                          subjectName: lowestSubjectItem.subjectName,
                          color: lowestSubjectItem.color,
                        })
                      }
                      className="inline-flex min-h-[30px] shrink-0 whitespace-nowrap items-center gap-1 rounded-xl border border-amber-300/45 bg-amber-400/20 px-3 text-[11px] font-semibold text-amber-100 hover:bg-amber-400/30 cursor-pointer"
                    >
                      <Users className="h-3 w-3" />
                      <span>Inspect Students</span>
                    </button>

                    <Link
                      href="/institute/homework"
                      className="inline-flex min-h-[30px] shrink-0 whitespace-nowrap items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 text-[11px] font-semibold text-white hover:border-violet-400/50"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Assign</span>
                    </Link>
                  </div>
                </div>
              )}

              {scopedSubjects.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-400">
                  No student focus sessions logged over the past 30 days.
                </p>
              ) : (
                <div className="mt-5 space-y-3">
                  {scopedSubjects.map((item, idx) => (
                    <button
                      key={item.normalizedKey}
                      type="button"
                      onMouseEnter={() => setSelectedSliceIdx(idx)}
                      onMouseLeave={() => setSelectedSliceIdx(null)}
                      onClick={() =>
                        setDrilldownSubject({
                          normalizedKey: item.normalizedKey,
                          subjectName: item.subjectName,
                          color: item.color,
                        })
                      }
                      className="group block w-full rounded-xl p-1.5 text-left transition-colors hover:bg-white/[0.04] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                COLOR_HEX[item.color] ?? "#8b5cf6",
                            }}
                          />
                          <span className="truncate font-semibold text-white group-hover:text-cyan-300">
                            {item.subjectName}
                          </span>
                          {item.isNeedsFocus && (
                            <span className="shrink-0 rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                              Needs Focus
                            </span>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-xs text-slate-300 tabular-nums">
                            {item.hours}h ({item.percentage}%)
                          </span>
                          <span className="hidden text-[10px] font-semibold text-cyan-300 group-hover:inline">
                            Inspect &rarr;
                          </span>
                        </div>
                      </div>

                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <motion.div
                          initial={{ width: "0%" }}
                          animate={{
                            width: `${item.minutes > 0 ? Math.max(4, item.percentage) : 2}%`,
                          }}
                          transition={{
                            duration: 0.75,
                            delay: 0.15 + idx * 0.06,
                            ease: SMOOTH_EASE,
                          }}
                          className={cn(
                            "h-full rounded-full bg-gradient-to-r",
                            item.isNeedsFocus
                              ? "from-rose-500 to-amber-400"
                              : BAR_GRADIENT_BY_COLOR[item.color],
                          )}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.section>

          {/* Right (5 Cols): Student-Dashboard-Style Rounded-Cap Donut Card */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.22, ease: SMOOTH_EASE }}
            className="glass-card flex flex-col justify-between rounded-3xl p-4 sm:p-6 lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">Subject Mix</h2>
              <span className="text-xs font-medium text-slate-400">
                {activeBatch ? activeBatch.name : "All Batches"}
              </span>
            </div>

            {totalSubjectHours === 0 || scopedSubjects.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                <div className="h-[152px] w-[152px] rounded-full border-[14px] border-white/[0.06]" />
                <p className="mt-4 text-xs text-slate-400">
                  No subject data logged in this scope yet
                </p>
              </div>
            ) : (
              <>
                <div className="my-4 flex items-center justify-center">
                  <div className="relative flex h-[168px] w-[168px] items-center justify-center">
                    <svg
                      viewBox="0 0 150 150"
                      className="h-full w-full -rotate-90 overflow-visible"
                      aria-hidden="true"
                    >
                      <circle
                        cx="75"
                        cy="75"
                        r={donutR}
                        fill="none"
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="15"
                      />

                      {scopedSubjects
                        .filter((s) => s.minutes > 0)
                        .map((item, idx, nonZeroList) => {
                          const frac =
                            totalSubjectHours > 0
                              ? item.hours / totalSubjectHours
                              : 0;
                          const arcLen = frac * donutC;
                          const gap = nonZeroList.length > 1 ? 14 : 0;
                          const visibleLen = Math.max(4, arcLen - gap);
                          const dashOffset = -(runningOffset + gap / 2);
                          runningOffset += arcLen;
                          const isSelected = selectedSliceIdx === idx;
                          const strokeHex =
                            COLOR_HEX[item.color] ?? "#8b5cf6";

                          return (
                            <motion.circle
                              key={item.normalizedKey}
                              cx="75"
                              cy="75"
                              r={donutR}
                              fill="none"
                              stroke={strokeHex}
                              strokeWidth={isSelected ? 17 : 15}
                              strokeLinecap="round"
                              strokeDashoffset={dashOffset}
                              initial={{
                                strokeDasharray: `0 ${donutC}`,
                                opacity: 0,
                              }}
                              animate={{
                                strokeDasharray: `${visibleLen} ${donutC}`,
                                opacity:
                                  selectedSliceIdx === null || isSelected
                                    ? 1
                                    : 0.4,
                              }}
                              transition={{
                                duration: 0.85,
                                delay: 0.15 + idx * 0.08,
                                ease: SMOOTH_EASE,
                              }}
                              className="cursor-pointer transition-[stroke-width] duration-300"
                              onMouseEnter={() => setSelectedSliceIdx(idx)}
                              onMouseLeave={() => setSelectedSliceIdx(null)}
                              onClick={() =>
                                setDrilldownSubject({
                                  normalizedKey: item.normalizedKey,
                                  subjectName: item.subjectName,
                                  color: item.color,
                                })
                              }
                            />
                          );
                        })}
                    </svg>

                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                      {activeSlice ? (
                        <>
                          <span className="font-mono text-xl font-bold text-white tabular-nums">
                            {activeSlice.percentage}%
                          </span>
                          <span className="line-clamp-1 max-w-[90px] text-[10.5px] font-medium text-slate-300">
                            {activeSlice.subjectName}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="font-mono text-xl font-bold text-white tabular-nums">
                            <AnimatedNumber
                              value={totalSubjectHours}
                              decimals={1}
                              suffix="h"
                            />
                          </span>
                          <span className="text-[11px] font-medium text-slate-400">
                            30d total
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Inline Bottom Dot Legend */}
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1 text-xs">
                  {scopedSubjects
                    .filter((s) => s.minutes > 0)
                    .slice(0, 4)
                    .map((item, idx) => (
                      <button
                        key={item.normalizedKey}
                        type="button"
                        onMouseEnter={() => setSelectedSliceIdx(idx)}
                        onMouseLeave={() => setSelectedSliceIdx(null)}
                        onClick={() =>
                          setDrilldownSubject({
                            normalizedKey: item.normalizedKey,
                            subjectName: item.subjectName,
                            color: item.color,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: COLOR_HEX[item.color] ?? "#8b5cf6",
                          }}
                        />
                        <span className="max-w-[80px] truncate font-medium">
                          {item.subjectName}
                        </span>
                        <span className="font-mono text-slate-400 tabular-nums">
                          {item.percentage}%
                        </span>
                      </button>
                    ))}
                </div>
              </>
            )}
          </motion.section>
        </div>

        {/* ROW 3: Capped & Searchable Batch Performance (5 Cols) | Student Consistency & Risk Radar (7 Cols) */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Batch Performance Cards (5 Cols — Capped at 3 + Search so 80 Batches Never Break Layout) */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.24, ease: SMOOTH_EASE }}
            className="glass-card flex flex-col justify-between rounded-3xl p-4 sm:p-6 lg:col-span-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarRange className="h-4 w-4 text-violet-300" />
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Batch Performance
                    </h2>
                    <p className="text-xs text-slate-400">
                      Click any batch card to filter the entire page
                    </p>
                  </div>
                </div>

                <Link
                  href="/institute/batches"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-violet-300 hover:text-white"
                >
                  <span>Manage</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Compact Search inside Batch Performance when >3 Batches exist */}
              {selectedBatchId === "all" &&
                data.batchComparison.length > DEFAULT_VISIBLE_BATCH_CARDS && (
                  <div className="relative mt-4">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={batchCardSearch}
                      onChange={(e) => setBatchCardSearch(e.target.value)}
                      placeholder={`Filter ${data.batchComparison.length} batches...`}
                      className="glass-subcard h-8.5 w-full rounded-xl pl-8.5 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-violet-400/50 focus:outline-none"
                    />
                  </div>
                )}

              {displayedBatchCards.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-400">
                  {data.batchComparison.length === 0
                    ? "Create coaching batches and enroll students to view batch rings."
                    : "No batches match your search."}
                </p>
              ) : (
                <div
                  className={cn(
                    "mt-4 space-y-3",
                    showAllBatches &&
                      displayedBatchCards.length > 4 &&
                      "max-h-[540px] overflow-y-auto pr-1",
                  )}
                >
                  {displayedBatchCards.map((batch) => {
                    const focusPacePct = Math.min(
                      100,
                      Math.round((batch.avgWeeklyFocusHours / 14) * 100),
                    );
                    const isFocused = selectedBatchId === batch.batchId;

                    return (
                      <div
                        key={batch.batchId}
                        onClick={() =>
                          setSelectedBatchId((prev) =>
                            prev === batch.batchId ? "all" : batch.batchId,
                          )
                        }
                        className={cn(
                          "glass-subcard rounded-2xl p-4 transition-colors cursor-pointer",
                          isFocused
                            ? "border-violet-400/60 bg-violet-500/[0.08]"
                            : "hover:border-violet-400/40",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <h3 className="truncate text-sm font-bold text-white">
                              {batch.batchName}
                            </h3>
                            <span
                              className={cn(
                                "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                                BADGE_BY_COLOR[batch.color],
                              )}
                            >
                              {batch.subjectName}
                            </span>
                          </div>

                          <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                            {batch.studentCount} student
                            {batch.studentCount === 1 ? "" : "s"}
                          </span>
                        </div>

                        <div className="mt-4 grid grid-cols-3 gap-2">
                          <MiniCircularGauge
                            percent={focusPacePct}
                            valueText={`${batch.avgWeeklyFocusHours}h`}
                            label="Avg 7d Focus"
                            strokeColor="#22d3ee"
                          />
                          <MiniCircularGauge
                            percent={batch.homeworkCompletionRate}
                            valueText={
                              batch.homeworkCompletionRate !== null
                                ? `${batch.homeworkCompletionRate}%`
                                : "—"
                            }
                            label="Homework"
                            strokeColor="#10b981"
                          />
                          <MiniCircularGauge
                            percent={batch.avgTestReadiness}
                            valueText={
                              batch.avgTestReadiness !== null
                                ? `${batch.avgTestReadiness}%`
                                : "—"
                            }
                            label="Readiness"
                            strokeColor="#8b5cf6"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Expand / Collapse Footer when >3 Batches */}
            {filteredBatchCards.length > DEFAULT_VISIBLE_BATCH_CARDS &&
              batchCardSearch.trim().length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllBatches((prev) => !prev)}
                  className="glass-subcard mt-4 flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-cyan-200 transition-colors hover:border-violet-400/50 hover:text-white cursor-pointer"
                >
                  <span>
                    {showAllBatches
                      ? "Show Top 3 Batches"
                      : `View All ${filteredBatchCards.length} Batches`}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-200",
                      showAllBatches && "rotate-180",
                    )}
                  />
                </button>
              )}
          </motion.section>

          {/* Student Consistency & Risk Radar (7 Cols) */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.28, ease: SMOOTH_EASE }}
            className="glass-card rounded-3xl p-4 sm:p-6 lg:col-span-7"
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-amber-300" />
                <div>
                  <h2 className="text-base font-bold text-white">
                    {sortBy === "needs_boost"
                      ? "Student Risk & Lagging Radar"
                      : "Student Consistency Leaderboard"}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {sortBy === "needs_boost"
                      ? "Showing inactive or low-focus students first for quick follow-up"
                      : "Ranked by study hours and homework completion"}
                  </p>
                </div>
              </div>

              {/* Single-Line Non-Wrapping Sort Pills */}
              <div className="inline-flex self-start overflow-x-auto no-scrollbar rounded-xl border border-white/[0.08] bg-white/[0.03] p-0.5 sm:self-center">
                {(
                  [
                    { id: "needs_boost", label: "Needs Boost" },
                    { id: "focus7d", label: "Top 7d" },
                    { id: "focus30d", label: "30d" },
                    { id: "homework", label: "Homework" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSortBy(tab.id)}
                    className={cn(
                      "min-h-[28px] shrink-0 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-semibold transition-colors cursor-pointer",
                      sortBy === tab.id
                        ? tab.id === "needs_boost"
                          ? "border border-rose-400/40 bg-rose-500/30 text-rose-100"
                          : "bg-violet-600/40 text-white"
                        : "text-slate-400 hover:text-white",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {scopedStudents.length > 0 && (
              <div className="relative mt-4">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by student name, roll number, or class..."
                  className="glass-subcard h-9 w-full rounded-xl pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-violet-400/50 focus:outline-none"
                />
              </div>
            )}

            {sortedLeaderboard.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-400">
                {scopedStudents.length === 0
                  ? "No active students in this batch yet."
                  : "No students match your search filter."}
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {sortedLeaderboard.map((row, idx) => {
                  const barPct = Math.min(
                    100,
                    Math.max(
                      row.focusMinutes7d > 0 ? 6 : 0,
                      Math.round(
                        (row.focusMinutes7d / maxLeaderboardMinutes7d) * 100,
                      ),
                    ),
                  );
                  const isNudging = nudgingStudentId === row.studentId;
                  const isNudged = nudgedStudentIds.has(row.studentId);
                  const isWeak =
                    row.focusMinutes7d < 60 ||
                    row.homeworkPendingCount > 0 ||
                    (row.testCount > 0 &&
                      row.avgReadiness !== null &&
                      row.avgReadiness < 50);

                  return (
                    <Link
                      key={row.studentId}
                      href={`/institute/students/${row.studentId}`}
                      className="glass-subcard glass-list-item group flex flex-col justify-between gap-3 rounded-2xl p-3.5 transition-all hover:border-violet-400/45 hover:bg-white/[0.06] sm:flex-row sm:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {sortBy === "needs_boost" ? (
                          <span
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-bold",
                              isWeak
                                ? "border-rose-400/45 bg-rose-500/15 text-rose-200"
                                : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
                            )}
                          >
                            {isWeak ? "!" : "OK"}
                          </span>
                        ) : (
                          <span
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-bold",
                              getRankBadgeStyle(idx + 1),
                            )}
                          >
                            #{idx + 1}
                          </span>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-bold text-white transition-colors group-hover:text-cyan-300">
                              {row.fullName}
                            </span>
                            {row.rollNo && (
                              <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-slate-200">
                                Roll #{row.rollNo}
                              </span>
                            )}
                            {row.className && (
                              <span className="rounded-full border border-cyan-400/30 bg-cyan-500/12 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                                {row.className}
                              </span>
                            )}
                          </div>

                          {sortBy === "needs_boost" && isWeak && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {row.focusMinutes7d < 60 && (
                                <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                  {formatHoursShort(row.focusMinutes7d)} 7d Focus
                                </span>
                              )}
                              {row.homeworkPendingCount > 0 && (
                                <span className="rounded-md border border-rose-400/35 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-200">
                                  {row.homeworkPendingCount} Pending HW
                                </span>
                              )}
                              {row.testCount > 0 &&
                                row.avgReadiness !== null &&
                                row.avgReadiness < 50 && (
                                <span className="rounded-md border border-cyan-400/35 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
                                  Readiness {row.avgReadiness}%
                                </span>
                              )}
                            </div>
                          )}

                          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400 tabular-nums">
                            <span>
                              30d: {formatHoursShort(row.focusMinutes30d)}
                            </span>
                            <span>
                              Homework:{" "}
                              {row.homeworkRate !== null
                                ? `${row.homeworkRate}%`
                                : "—"}
                            </span>
                            <span>
                              Readiness:{" "}
                              {row.avgReadiness !== null
                                ? `${row.avgReadiness}%`
                                : "—"}
                            </span>
                          </div>

                          <div className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/[0.07]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500"
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2.5 sm:justify-end">
                        <div className="text-left sm:text-right">
                          <p className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
                            {formatHoursShort(row.focusMinutes7d)}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            7-day focus
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isNudging || isNudged}
                          onClick={(e) =>
                            handleNudgeStudent(e, row.studentId, row.fullName)
                          }
                          className={cn(
                            "inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer",
                            isNudged
                              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                              : "border-white/[0.12] bg-white/[0.04] text-slate-200 hover:border-violet-400/50 hover:text-white",
                          )}
                        >
                          {isNudging ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : isNudged ? (
                            <Check className="h-3 w-3 text-emerald-300" />
                          ) : (
                            <Send className="h-3 w-3 text-cyan-300" />
                          )}
                          <span>{isNudged ? "Sent" : "Nudge"}</span>
                        </button>

                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition-colors group-hover:border-cyan-400/40 group-hover:text-cyan-200">
                          <ArrowUpRight className="h-4 w-4" />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </motion.section>
        </div>

        {/* SUBJECT DRILL-DOWN MODAL */}
        <AnimatePresence>
          {drilldownSubject && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrilldownSubject(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.25, ease: SMOOTH_EASE }}
                onClick={(e) => e.stopPropagation()}
                className="glass-card flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/[0.12] p-5 sm:p-6"
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            COLOR_HEX[drilldownSubject.color] ?? "#8b5cf6",
                        }}
                      />
                      <h3 className="text-lg font-bold text-white">
                        {drilldownSubject.subjectName} — Student Breakdown
                      </h3>
                      <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
                        {activeBatch ? activeBatch.name : "All Batches"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Sorted lowest {drilldownSubject.subjectName} hours first
                      so you can immediately spot students who need help.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDrilldownSubject(null)}
                    aria-label="Close modal"
                    className="glass-subcard flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div>
                      <span className="text-slate-400">Total Logged: </span>
                      <strong className="font-mono text-cyan-300 tabular-nums">
                        {drilldownTotalHours}h
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400">
                        Zero-Hour Students:{" "}
                      </span>
                      <strong className="font-mono text-rose-300 tabular-nums">
                        {drilldownZeroCount} / {drilldownStudents.length}
                      </strong>
                    </div>
                  </div>

                  {drilldownStudents.some((s) => s.subjectMinutes < 60) && (
                    <button
                      type="button"
                      disabled={isBulkNudgingSubject}
                      onClick={handleBulkNudgeSubject}
                      className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.35)] hover:opacity-95 disabled:opacity-50 cursor-pointer"
                    >
                      {isBulkNudgingSubject ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>
                        Nudge Lagging (
                        {
                          drilldownStudents.filter((s) => s.subjectMinutes < 60)
                            .length
                        }
                        )
                      </span>
                    </button>
                  )}
                </div>

                <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
                  {drilldownStudents.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      No students enrolled in this scope.
                    </p>
                  ) : (
                    drilldownStudents.map((st) => {
                      const isZero = st.subjectMinutes === 0;
                      const isLow =
                        st.subjectMinutes > 0 && st.subjectMinutes < 60;
                      const isNudging = nudgingStudentId === st.studentId;
                      const isNudged = nudgedStudentIds.has(st.studentId);

                      return (
                        <div
                          key={st.studentId}
                          className="glass-subcard flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/institute/students/${st.studentId}`}
                                className="truncate text-sm font-bold text-white hover:text-cyan-300"
                              >
                                {st.fullName}
                              </Link>
                              {st.rollNo && (
                                <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-slate-200">
                                  #{st.rollNo}
                                </span>
                              )}
                              {isZero && (
                                <span className="rounded-md border border-rose-400/40 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-200">
                                  0h in {drilldownSubject.subjectName}
                                </span>
                              )}
                              {isLow && (
                                <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
                                  Low Focus
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                              Overall 30d: {formatHoursShort(st.focusMinutes30d)}{" "}
                              &bull; Homework:{" "}
                              {st.homeworkRate !== null
                                ? `${st.homeworkRate}%`
                                : "—"}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            <div className="text-right">
                              <p
                                className={cn(
                                  "font-mono text-sm font-bold tabular-nums",
                                  isZero
                                    ? "text-rose-300"
                                    : isLow
                                      ? "text-amber-300"
                                      : "text-cyan-300",
                                )}
                              >
                                {st.subjectHours}h
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {drilldownSubject.subjectName}
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={isNudging || isNudged}
                              onClick={(e) =>
                                handleNudgeStudent(
                                  e,
                                  st.studentId,
                                  st.fullName,
                                  drilldownSubject.subjectName,
                                )
                              }
                              className={cn(
                                "inline-flex min-h-[30px] items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer",
                                isNudged
                                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                                  : "border-white/[0.12] bg-white/[0.04] text-slate-200 hover:border-violet-400/50 hover:text-white",
                              )}
                            >
                              {isNudging ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : isNudged ? (
                                <Check className="h-3 w-3 text-emerald-300" />
                              ) : (
                                <Send className="h-3 w-3 text-cyan-300" />
                              )}
                              <span>{isNudged ? "Sent" : "Nudge"}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}