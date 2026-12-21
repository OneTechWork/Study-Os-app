"use client";

import * as React from "react";
import Link from "next/link";
import { motion, MotionConfig } from "framer-motion";
import {
  ArrowUpRight,
  BellRing,
  CalendarRange,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Copy,
  Flame,
  GraduationCap,
  Loader2,
  MapPin,
  Plus,
  Send,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast-provider";
import {
  nudgeAllAtRiskStudentsAction,
  sendBatchClassAlertAction,
} from "@/lib/actions/institute-dashboard-actions";
import { sendPersonalStudentPushAction } from "@/lib/actions/institute-student-actions";
import {
  nudgeLowReadinessStudentsAction,
  remindPendingHomeworkAction,
} from "@/lib/actions/institute-broadcasts";
import {
  AnimatedNumber,
  InstituteConsistencyHeatmap,
  StudentStyleDonutCard,
  StudentStylePerformanceChart,
  type ComboChartDayPoint,
  type DonutMode,
  type DonutSliceItem,
} from "@/components/institute/command-center-charts";
import type {
  CommandBatchItem,
  CommandRecentBroadcastItem,
  CommandStudentTelemetry,
  InstituteCommandCenterData,
} from "@/lib/queries/institute-dashboard";
import type { SubjectColor } from "@/types";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const COLOR_HEX: Record<SubjectColor, string> = {
  violet: "#8b5cf6",
  cyan: "#22d3ee",
  emerald: "#10b981",
  amber: "#fbbf24",
  rose: "#fb7185",
  blue: "#38bdf8",
};

const EXTRA_DONUT_HEX = [
  "#10b981",
  "#22d3ee",
  "#fbbf24",
  "#8b5cf6",
  "#fb7185",
  "#60a5fa",
];

function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  return (Number(h) || 0) * 60 + (Number(m) || 0);
}

function formatDuration(minutes: number): string {
  if (minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "ST"
  );
}

export function InstituteCommandCenter({
  data,
}: {
  data: InstituteCommandCenterData;
}) {
  const { showToast } = useToast();

  const [selectedBatchId, setSelectedBatchId] = React.useState<string>("all");
  const [donutMode, setDonutMode] = React.useState<DonutMode>("subject");
  const [copiedInvite, setCopiedInvite] = React.useState(false);

  const [nudgingStudentId, setNudgingStudentId] = React.useState<string | null>(
    null,
  );
  const [nudgedStudentIds, setNudgedStudentIds] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [isBulkNudging, setIsBulkNudging] = React.useState(false);

  const [alertingBatchId, setAlertingBatchId] = React.useState<string | null>(
    null,
  );
  const [alertedBatchIds, setAlertedBatchIds] = React.useState<Set<string>>(
    () => new Set(),
  );

  const [remindingBroadcastId, setRemindingBroadcastId] = React.useState<
    string | null
  >(null);
  const [remindedBroadcastIds, setRemindedBroadcastIds] = React.useState<
    Set<string>
  >(() => new Set());

  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyInviteLink = async () => {
    try {
      const inviteUrl = `${window.location.origin}/join/${data.institute.joinCode}`;
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      showToast("Invite link copied!", "success");
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedInvite(false), 2500);
    } catch {
      showToast(
        `Copy failed — share code ${data.institute.joinCode} manually.`,
        "error",
      );
    }
  };

  const scopedStudents = React.useMemo(() => {
    if (selectedBatchId === "all") return data.students;
    return data.students.filter((st) => st.batchIds.includes(selectedBatchId));
  }, [data.students, selectedBatchId]);

  const scopedStudentSet = React.useMemo(
    () => new Set(scopedStudents.map((s) => s.studentId)),
    [scopedStudents],
  );

  const comboSeries = React.useMemo<ComboChartDayPoint[]>(() => {
    return data.dailySeries30d.map((day) => {
      let focusMins = 0;
      let activeCount = 0;
      let tasksDone = 0;

      for (const [sid, mins] of Object.entries(day.focusMinutesByStudent)) {
        if (!scopedStudentSet.has(sid)) continue;
        focusMins += mins;
        if (mins > 0) activeCount += 1;
      }

      for (const [sid, count] of Object.entries(day.tasksCompletedByStudent)) {
        if (!scopedStudentSet.has(sid)) continue;
        tasksDone += count;
      }

      return {
        dateKey: day.dateKey,
        shortLabel: day.shortLabel,
        studyHours: Number((focusMins / 60).toFixed(1)),
        activeStudentsCount: activeCount,
        tasksCompleted: tasksDone,
      };
    });
  }, [data.dailySeries30d, scopedStudentSet]);

  const scopedMetrics = React.useMemo(() => {
    const count = scopedStudents.length;
    let activeTodayCount = 0;
    let activeWeekCount = 0;
    let totalFocusToday = 0;
    let totalFocus7d = 0;
    let totalFocusPrev7d = 0;

    for (const st of scopedStudents) {
      if (st.focusMinutesTodayIst > 0) activeTodayCount += 1;
      if (st.focusMinutes7d >= 30) activeWeekCount += 1;
      totalFocusToday += st.focusMinutesTodayIst;
      totalFocus7d += st.focusMinutes7d;
      totalFocusPrev7d += st.focusMinutesPrev7d;
    }

    const totalHours7d = Number((totalFocus7d / 60).toFixed(1));
    const avgHoursPerStudent =
      count > 0 ? Number((totalFocus7d / 60 / count).toFixed(1)) : 0;

    let wowText = "No prev 7d data";
    if (totalFocusPrev7d > 0) {
      const pct = Math.round(
        ((totalFocus7d - totalFocusPrev7d) / totalFocusPrev7d) * 100,
      );
      wowText = `${pct >= 0 ? "+" : ""}${pct}% vs prev 7d`;
    } else if (totalFocus7d > 0) {
      wowText = "Active this week";
    }

    let hwCompleted = 0;
    let hwPending = 0;
    let hwOverdue = 0;
    for (const link of data.homeworkLinks) {
      if (!scopedStudentSet.has(link.studentId)) continue;
      if (link.status === "completed") hwCompleted += 1;
      else if (link.status === "overdue") hwOverdue += 1;
      else hwPending += 1;
    }

    let testSum = 0;
    let testSamples = 0;
    let scopedTestsCount = 0;
    for (const test of data.testItems) {
      let hasScopedTarget = false;
      for (const [sid, val] of Object.entries(test.readinessByStudent)) {
        if (!scopedStudentSet.has(sid)) continue;
        hasScopedTarget = true;
        testSum += val;
        testSamples += 1;
      }
      if (hasScopedTarget) scopedTestsCount += 1;
    }
    const avgTestReadiness: number | null =
      testSamples > 0 ? Math.round(testSum / testSamples) : null;

    return {
      count,
      activeTodayCount,
      activeWeekCount,
      totalFocusToday,
      totalHours7d,
      avgHoursPerStudent,
      wowText,
      hwCompleted,
      hwPending,
      hwOverdue,
      scopedTestsCount,
      avgTestReadiness,
    };
  }, [scopedStudents, scopedStudentSet, data.homeworkLinks, data.testItems]);

  const donutMiddleLabel = selectedBatchId === "all" ? "Batch" : "Student";

  const donutSlices = React.useMemo<DonutSliceItem[]>(() => {
    if (donutMode === "subject") {
      return data.subjectBreakdowns30d
        .map((sub, idx) => {
          let mins = 0;
          for (const [sid, m] of Object.entries(sub.minutesByStudent)) {
            if (scopedStudentSet.has(sid)) mins += m;
          }
          return {
            id: sub.normalizedKey,
            label: sub.subjectName,
            minutes: mins,
            hexColor:
              COLOR_HEX[sub.color] ??
              EXTRA_DONUT_HEX[idx % EXTRA_DONUT_HEX.length],
          };
        })
        .filter((e) => e.minutes > 0)
        .sort((a, b) => b.minutes - a.minutes);
    }

    if (donutMode === "batch") {
      if (selectedBatchId === "all") {
        const batchFloatMap = new Map<string, number>();
        let unassignedFloat = 0;

        for (const st of scopedStudents) {
          if (st.focusMinutes30d <= 0) continue;
          if (st.batchIds.length === 0) {
            unassignedFloat += st.focusMinutes30d;
          } else {
            const share = st.focusMinutes30d / st.batchIds.length;
            for (const bid of st.batchIds) {
              batchFloatMap.set(bid, (batchFloatMap.get(bid) ?? 0) + share);
            }
          }
        }

        const list = data.batches
          .map((b, idx) => ({
            id: b.id,
            label: b.name,
            minutes: Math.round(batchFloatMap.get(b.id) ?? 0),
            hexColor:
              COLOR_HEX[b.color] ??
              EXTRA_DONUT_HEX[idx % EXTRA_DONUT_HEX.length],
          }))
          .filter((s) => s.minutes > 0)
          .sort((a, b) => b.minutes - a.minutes);

        if (Math.round(unassignedFloat) > 0) {
          list.push({
            id: "unassigned",
            label: "Unassigned",
            minutes: Math.round(unassignedFloat),
            hexColor: "#64748b",
          });
        }
        return list;
      }

      return scopedStudents
        .filter((st) => st.focusMinutes30d > 0)
        .sort((a, b) => b.focusMinutes30d - a.focusMinutes30d)
        .map((st, idx) => ({
          id: st.studentId,
          label: st.fullName,
          minutes: st.focusMinutes30d,
          hexColor:
            COLOR_HEX[st.avatarColor] ??
            EXTRA_DONUT_HEX[idx % EXTRA_DONUT_HEX.length],
        }));
    }

    return data.timeSlotBreakdowns30d
      .map((slot) => {
        let mins = 0;
        for (const [sid, m] of Object.entries(slot.minutesByStudent)) {
          if (scopedStudentSet.has(sid)) mins += m;
        }
        return {
          id: slot.slotKey,
          label: slot.label,
          minutes: mins,
          hexColor: COLOR_HEX[slot.color],
        };
      })
      .filter((s) => s.minutes > 0);
  }, [
    donutMode,
    data.subjectBreakdowns30d,
    data.batches,
    data.timeSlotBreakdowns30d,
    scopedStudentSet,
    scopedStudents,
    selectedBatchId,
  ]);

  const { todaysClasses, nextScheduledClass } = React.useMemo(() => {
    const batchPool = data.batches.filter(
      (b) => selectedBatchId === "all" || b.id === selectedBatchId,
    );

    const todayList = batchPool
      .filter((b) => b.repeatDays.includes(data.istMeta.todayMondayIdx))
      .map((b) => {
        const startMins = hhmmToMinutes(b.startTime);
        const endMins = hhmmToMinutes(b.endTime);
        const nowMins = data.istMeta.nowIstMinutes;
        let status: "LIVE NOW" | "UPCOMING" | "COMPLETED" = "UPCOMING";
        if (nowMins >= startMins && nowMins < endMins) status = "LIVE NOW";
        else if (nowMins >= endMins) status = "COMPLETED";
        return { ...b, status };
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    let nextClass: { batch: CommandBatchItem; dayLabel: string } | null = null;
    if (todayList.length === 0 && batchPool.length > 0) {
      for (let offset = 1; offset <= 7; offset += 1) {
        const candidateIdx = (data.istMeta.todayMondayIdx + offset) % 7;
        const matches = batchPool
          .filter((b) => b.repeatDays.includes(candidateIdx))
          .sort((a, b) => a.startTime.localeCompare(b.startTime));
        if (matches.length > 0) {
          nextClass = {
            batch: matches[0],
            dayLabel: offset === 1 ? "Tomorrow" : DAY_LABELS[candidateIdx],
          };
          break;
        }
      }
    }

    return { todaysClasses: todayList, nextScheduledClass: nextClass };
  }, [data.batches, data.istMeta, selectedBatchId]);

  const attentionStudents = React.useMemo(() => {
    return scopedStudents
      .filter(
        (s) =>
          s.focusMinutes7d < 60 ||
          s.homeworkPendingCount > 0 ||
          (s.testCount > 0 && s.avgTestReadiness < 50),
      )
      .sort((a, b) => a.focusMinutes7d - b.focusMinutes7d);
  }, [scopedStudents]);

  const scopedBroadcasts = React.useMemo(() => {
    return data.recentBroadcasts
      .map((b) => {
        const scopedDone = b.completedStudentIds.filter((id) =>
          scopedStudentSet.has(id),
        ).length;
        const scopedPendingIds = b.pendingStudentIds.filter((id) =>
          scopedStudentSet.has(id),
        );
        const scopedPending = scopedPendingIds.length;
        const scopedTargeted = b.targetedStudentIds.filter((id) =>
          scopedStudentSet.has(id),
        ).length;
        const effectiveTotal = Math.max(
          scopedDone + scopedPending,
          scopedTargeted,
        );
        const progressPercent =
          effectiveTotal > 0
            ? Math.round((scopedDone / effectiveTotal) * 100)
            : 0;

        return {
          ...b,
          scopedPendingIds,
          scopedPending,
          scopedDone,
          effectiveTotal,
          progressPercent,
        };
      })
      .filter((b) => b.effectiveTotal > 0)
      .slice(0, 3);
  }, [data.recentBroadcasts, scopedStudentSet]);

  const handleQuickNudgeStudent = async (st: CommandStudentTelemetry) => {
    if (nudgingStudentId || nudgedStudentIds.has(st.studentId)) return;
    setNudgingStudentId(st.studentId);
    try {
      const res = await sendPersonalStudentPushAction({
        studentId: st.studentId,
        title: `Study Check-In • ${data.institute.name}`,
        message: `Hi ${st.fullName}, log at least 30 mins on your StudyOS Focus timer today to stay on track!`,
      });
      if (res.success) {
        setNudgedStudentIds((prev) => new Set(prev).add(st.studentId));
        showToast(res.message ?? `Nudge sent to ${st.fullName}!`, "success");
      } else {
        showToast(res.error ?? "Unable to send nudge.", "error");
      }
    } catch {
      showToast("Network error while sending push nudge.", "error");
    } finally {
      setNudgingStudentId(null);
    }
  };

  const handleBulkNudgeAttention = async () => {
    if (isBulkNudging || attentionStudents.length === 0) return;
    setIsBulkNudging(true);
    try {
      const targetIds = attentionStudents.map((s) => s.studentId);
      const res = await nudgeAllAtRiskStudentsAction({ studentIds: targetIds });
      if (res.success) {
        setNudgedStudentIds((prev) => {
          const next = new Set(prev);
          for (const id of targetIds) next.add(id);
          return next;
        });
        showToast(res.message ?? "Reminders sent!", "success");
      } else {
        showToast(res.error ?? "Failed to send reminders.", "error");
      }
    } catch {
      showToast("Network error while nudging students.", "error");
    } finally {
      setIsBulkNudging(false);
    }
  };

  const handleAlertBatchClass = async (batchId: string) => {
    if (alertingBatchId || alertedBatchIds.has(batchId)) return;
    setAlertingBatchId(batchId);
    try {
      const res = await sendBatchClassAlertAction({ batchId });
      if (res.success) {
        setAlertedBatchIds((prev) => new Set(prev).add(batchId));
        showToast(res.message ?? "Batch class reminder sent!", "success");
      } else {
        showToast(res.error ?? "Unable to notify enrolled students.", "error");
      }
    } catch {
      showToast("Network error while alerting batch.", "error");
    } finally {
      setAlertingBatchId(null);
    }
  };

  const handleRemindBroadcast = async (
    broadcast: CommandRecentBroadcastItem & { scopedPendingIds?: string[] },
  ) => {
    if (remindingBroadcastId || remindedBroadcastIds.has(broadcast.id)) return;
    setRemindingBroadcastId(broadcast.id);
    const targetOptions =
      selectedBatchId !== "all" && broadcast.scopedPendingIds?.length
        ? { targetStudentIds: broadcast.scopedPendingIds }
        : undefined;
    try {
      const res =
        broadcast.type === "test"
          ? await nudgeLowReadinessStudentsAction(broadcast.id, targetOptions)
          : await remindPendingHomeworkAction(broadcast.id, targetOptions);
      if (res.success) {
        setRemindedBroadcastIds((prev) => new Set(prev).add(broadcast.id));
        showToast(res.message ?? "Reminder sent!", "success");
      } else {
        showToast(res.error ?? "Unable to send reminder.", "error");
      }
    } catch {
      showToast("Network error while sending reminder.", "error");
    } finally {
      setRemindingBroadcastId(null);
    }
  };

  const isBrandNewInstitute = data.students.length === 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="w-full max-w-full pb-28 lg:pb-8 space-y-5 sm:space-y-6">
        {/* HEADER — Exact Student Dashboard Greeting + Top Glass Chips + Glowing CTA */}
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="flex flex-wrap items-center gap-2.5"
            >
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {data.institute.name}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
            </motion.div>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.05, ease: EASE_OUT }}
              className="mt-1 text-xs text-slate-400 sm:text-sm"
            >
              {data.institute.coachingType}
              {data.institute.city ? ` • ${data.institute.city}` : ""} &bull;{" "}
              {scopedMetrics.count} active student
              {scopedMetrics.count === 1 ? "" : "s"} &amp; batch telemetry
            </motion.p>
          </div>

          {/* Right Action Cluster (Exact Student Dashboard Style) */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.08, ease: EASE_OUT }}
            className="flex flex-col items-start gap-2.5 lg:items-end"
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyInviteLink}
                className="glass-subcard inline-flex min-h-[34px] touch-manipulation items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white cursor-pointer"
              >
                <span>{data.institute.joinCode}</span>
                {copiedInvite ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-cyan-300" />
                )}
              </button>

              <Link
                href="/institute/students"
                className="glass-subcard inline-flex min-h-[34px] touch-manipulation items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/50 hover:text-white"
              >
                <UserPlus className="h-3.5 w-3.5 text-cyan-300" />
                <span>Connect Student</span>
              </Link>
            </div>

            <Link
              href="/institute/homework"
              className="inline-flex min-h-[38px] touch-manipulation items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.45)] transition-opacity hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Assign Homework</span>
            </Link>
          </motion.div>
        </div>

        {/* Batch Scope Pills (Only if batches exist) */}
        {data.batches.length > 0 && (
          <div className="flex w-full sm:w-fit items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedBatchId("all")}
              className={cn(
                "relative min-h-[32px] shrink-0 whitespace-nowrap touch-manipulation rounded-xl px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                selectedBatchId === "all"
                  ? "text-white"
                  : "glass-subcard text-slate-400 hover:text-white",
              )}
            >
              {selectedBatchId === "all" && (
                <motion.span
                  layoutId="student-style-batch-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl border border-violet-400/50 bg-violet-600/35"
                />
              )}
              <span className="relative z-10">
                All Batches ({data.students.length})
              </span>
            </button>

            {data.batches.map((b) => {
              const active = selectedBatchId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBatchId(b.id)}
                  className={cn(
                    "relative min-h-[32px] shrink-0 whitespace-nowrap touch-manipulation rounded-xl px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                    active
                      ? "text-white"
                      : "glass-subcard text-slate-400 hover:text-white",
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="student-style-batch-pill"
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
                    <span>{b.name}</span>
                    <span className="font-mono text-[10px] opacity-80">
                      ({b.enrolledStudentIds.length})
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {isBrandNewInstitute ? (
          <section className="glass-card rounded-3xl p-8 text-center">
            <Sparkles className="mx-auto h-9 w-9 text-violet-400" />
            <h2 className="mt-3 text-lg font-bold text-white">
              Connect Your First Student to Unlock Study Performance
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
              Share your institute invite link ({data.institute.joinCode}) or
              enter a Student Sync Key to see live study curves and consistency.
            </p>
            <Link
              href="/institute/students"
              className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 text-xs font-semibold text-white"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Connect Students</span>
            </Link>
          </section>
        ) : (
          <>
            {/* ROW 1: 4 Exact Student-Dashboard-Style KPI Cards (glass-card rounded-2xl) */}
            <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
              {/* KPI 1: Active Roster (Cyan Icon Badge + Cyan Subtext) */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.06, ease: EASE_OUT }}
                className="glass-card rounded-2xl p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">
                    Active Roster
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/15 text-cyan-300">
                    <Users className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2.5 text-2xl font-bold text-white tabular-nums">
                  <AnimatedNumber value={scopedMetrics.count} />{" "}
                  <span className="text-xs font-medium text-slate-400">
                    students
                  </span>
                </div>
                <p className="mt-2 text-xs font-medium text-cyan-300 tabular-nums">
                  {scopedMetrics.activeTodayCount} studied today &bull;{" "}
                  {scopedMetrics.activeWeekCount} active (7d)
                </p>
              </motion.div>

              {/* KPI 2: 7d Self-Study (Violet Icon Badge + Violet Subtext) */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.12, ease: EASE_OUT }}
                className="glass-card rounded-2xl p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">
                    7d Self-Study
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
                    <Flame className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2.5 text-2xl font-bold text-white tabular-nums">
                  <AnimatedNumber
                    value={scopedMetrics.totalHours7d}
                    decimals={1}
                    suffix="h"
                  />{" "}
                  <span className="text-xs font-medium text-slate-400">
                    logged
                  </span>
                </div>
                <p className="mt-2 text-xs font-medium text-violet-300 tabular-nums">
                  Avg {scopedMetrics.avgHoursPerStudent.toFixed(1)}h/student
                  &bull; {scopedMetrics.wowText}
                </p>
              </motion.div>

              {/* KPI 3: Pending Tasks (Rose Icon Badge + Rose Subtext) */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.18, ease: EASE_OUT }}
                className="glass-card rounded-2xl p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">
                    Pending Tasks
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-rose-400/25 bg-rose-500/15 text-rose-300">
                    <CheckSquare className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2.5 text-2xl font-bold text-white tabular-nums">
                  <AnimatedNumber value={scopedMetrics.hwPending} />
                </div>
                <p className="mt-2 text-xs font-medium text-rose-300 tabular-nums">
                  {scopedMetrics.hwOverdue} overdue &bull;{" "}
                  {scopedMetrics.hwCompleted} completed
                </p>
              </motion.div>

              {/* KPI 4: Upcoming Tests (Emerald Icon Badge + Emerald Subtext) */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.24, ease: EASE_OUT }}
                className="glass-card rounded-2xl p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">
                    Scheduled Tests
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/15 text-emerald-300">
                    <GraduationCap className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2.5 text-2xl font-bold text-white tabular-nums">
                  <AnimatedNumber value={scopedMetrics.scopedTestsCount} />
                </div>
                <p className="mt-2 text-xs font-medium text-emerald-300 tabular-nums">
                  {scopedMetrics.avgTestReadiness !== null
                    ? `Avg readiness: ${scopedMetrics.avgTestReadiness}%`
                    : "No tests scheduled yet"}
                </p>
              </motion.div>
            </section>

            {/* ROW 2: Study Performance (8 Cols) + Subject Mix Donut (4 Cols) */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-5">
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.18, ease: EASE_OUT }}
                className="glass-card rounded-3xl p-4 sm:p-6 lg:col-span-8"
              >
                <StudentStylePerformanceChart
                  series={comboSeries}
                  activeTargetStudentCount={Math.max(1, scopedMetrics.count)}
                />
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.24, ease: EASE_OUT }}
                className="glass-card rounded-3xl p-4 sm:p-6 lg:col-span-4"
              >
                <StudentStyleDonutCard
                  mode={donutMode}
                  onModeChange={setDonutMode}
                  middleTabLabel={donutMiddleLabel}
                  slices={donutSlices}
                />
              </motion.section>
            </div>

            {/* ROW 3: Full-Width 30-Day Study Consistency Strip (Exact Student Dashboard Bottom Card) */}
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.28, ease: EASE_OUT }}
              className="glass-card rounded-3xl p-4 sm:p-6"
            >
              <InstituteConsistencyHeatmap series={comboSeries} />
            </motion.section>

            {/* ROW 4: Clean 2-Column Live Operations (Schedule & Attention | Active Homework & Tests) */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-5">
              {/* Left (6 Cols): Today's Classes & Attention Triage */}
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.32, ease: EASE_OUT }}
                className="glass-card rounded-3xl p-4 sm:p-6 lg:col-span-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Today&apos;s Classes &amp; Follow-Ups
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Live IST batch timings &amp; students needing a check-in
                    </p>
                  </div>

                  {attentionStudents.length > 0 && (
                    <button
                      type="button"
                      disabled={isBulkNudging}
                      onClick={handleBulkNudgeAttention}
                      className="glass-subcard inline-flex min-h-[32px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-rose-200 hover:border-rose-400/50 cursor-pointer"
                    >
                      {isBulkNudging ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5 text-rose-300" />
                      )}
                      <span>Nudge All ({attentionStudents.length})</span>
                    </button>
                  )}
                </div>

                <div className="mt-4 space-y-2.5">
                  {todaysClasses.length === 0 ? (
                    <div className="glass-subcard flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <CalendarRange className="h-4 w-4 text-violet-300" />
                        <span className="text-xs text-slate-300">
                          {nextScheduledClass
                            ? `No classes today • Next: ${nextScheduledClass.batch.name} (${nextScheduledClass.dayLabel} ${nextScheduledClass.batch.startTime.slice(0, 5)})`
                            : `No classes scheduled for ${DAY_LABELS[data.istMeta.todayMondayIdx]}`}
                        </span>
                      </div>
                      <Link
                        href="/institute/batches"
                        className="shrink-0 text-xs font-semibold text-cyan-300 hover:text-white"
                      >
                        Batches &rarr;
                      </Link>
                    </div>
                  ) : (
                    todaysClasses.slice(0, 2).map((cls) => {
                      const isAlerted = alertedBatchIds.has(cls.id);
                      const isAlerting = alertingBatchId === cls.id;
                      return (
                        <div
                          key={cls.id}
                          className="glass-subcard flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-white">
                              {cls.name} &bull; {cls.subjectName}
                            </p>
                            <p className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-slate-400">
                              <span>
                                {cls.startTime.slice(0, 5)}–{cls.endTime.slice(0, 5)}
                              </span>
                              {cls.room && (
                                <span className="inline-flex items-center gap-0.5">
                                  <MapPin className="h-3 w-3 text-cyan-300" />
                                  {cls.room}
                                </span>
                              )}
                            </p>
                          </div>

                          {cls.status === "LIVE NOW" ? (
                            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                              LIVE
                            </span>
                          ) : cls.status === "COMPLETED" ? (
                            <span className="text-xs text-slate-400">Done</span>
                          ) : (
                            <button
                              type="button"
                              disabled={isAlerting || isAlerted}
                              onClick={() => handleAlertBatchClass(cls.id)}
                              className="glass-subcard inline-flex min-h-[30px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-white hover:border-cyan-400/50 cursor-pointer"
                            >
                              <BellRing className="h-3 w-3 text-cyan-300" />
                              <span>{isAlerted ? "Alerted" : "Alert"}</span>
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}

                  {attentionStudents.length === 0 ? (
                    <div className="glass-subcard flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        All connected students are active and up to date!
                      </span>
                    </div>
                  ) : (
                    attentionStudents.slice(0, 3).map((st) => {
                      const isNudging = nudgingStudentId === st.studentId;
                      const isNudged = nudgedStudentIds.has(st.studentId);
                      return (
                        <div
                          key={st.studentId}
                          className="glass-subcard flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-violet-400/35 bg-violet-500/15 font-mono text-[11px] font-bold text-violet-200">
                              {getInitials(st.fullName)}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/institute/students/${st.studentId}`}
                                className="truncate text-xs font-bold text-white hover:text-cyan-300"
                              >
                                {st.fullName}
                              </Link>
                              <p className="text-[11px] text-slate-400">
                                {st.focusMinutes7d < 60
                                  ? `Only ${formatDuration(st.focusMinutes7d)} study in 7d`
                                  : `${st.homeworkPendingCount} pending task(s)`}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isNudging || isNudged}
                            onClick={() => handleQuickNudgeStudent(st)}
                            className={cn(
                              "inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold cursor-pointer",
                              isNudged
                                ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                                : "glass-subcard text-white hover:border-violet-400/50",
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
                      );
                    })
                  )}
                </div>
              </motion.section>

              {/* Right (6 Cols): Active Homework & Tests Pulse */}
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.38, delay: 0.36, ease: EASE_OUT }}
                className="glass-card rounded-3xl p-4 sm:p-6 lg:col-span-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Homework &amp; Test Broadcasts
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Recent sheets &amp; exams synced to student accounts
                    </p>
                  </div>

                  <Link
                    href="/institute/homework"
                    className="glass-subcard inline-flex min-h-[30px] items-center gap-1 rounded-xl px-3 py-1 text-xs font-semibold text-slate-200 hover:border-violet-400/50 hover:text-white"
                  >
                    <span>View All</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                  </Link>
                </div>

                {scopedBroadcasts.length === 0 ? (
                  <div className="glass-subcard mt-4 flex flex-col items-center justify-center rounded-2xl px-4 py-8 text-center">
                    <Clock className="h-6 w-6 text-violet-300" />
                    <p className="mt-2 text-xs font-semibold text-white">
                      {selectedBatchId !== "all"
                        ? "No homework or tests assigned to this batch yet"
                        : "No homework or tests assigned yet"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Assign a practice sheet or test to monitor live completion.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {scopedBroadcasts.map((b) => {
                      const isReminding = remindingBroadcastId === b.id;
                      const isReminded = remindedBroadcastIds.has(b.id);
                      return (
                        <div
                          key={b.id}
                          className="glass-subcard flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-xs font-bold text-white">
                                {b.title}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                &bull; {b.subjectName}
                              </span>
                            </div>
                            <div className="mt-2 flex items-center gap-2.5">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                                <motion.div
                                  initial={{ width: "0%" }}
                                  animate={{
                                    width: `${Math.max(4, b.progressPercent)}%`,
                                  }}
                                  transition={{ duration: 0.7, ease: EASE_OUT }}
                                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500"
                                />
                              </div>
                              <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                                {b.scopedDone}/{b.effectiveTotal}
                              </span>
                            </div>
                          </div>

                          {b.scopedPending > 0 && (
                            <button
                              type="button"
                              disabled={isReminding || isReminded}
                              onClick={() => handleRemindBroadcast(b)}
                              className="glass-subcard inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-white hover:border-violet-400/50 cursor-pointer"
                            >
                              {isReminding ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : isReminded ? (
                                <Check className="h-3 w-3 text-emerald-300" />
                              ) : (
                                <BellRing className="h-3 w-3 text-cyan-300" />
                              )}
                              <span>{isReminded ? "Sent" : "Remind"}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.section>
            </div>
          </>
        )}
      </div>
    </MotionConfig>
  );
}