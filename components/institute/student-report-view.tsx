"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  BookOpen,
  Calendar,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Copy,
  Flame,
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Repeat,
  School,
  Send,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";
import { getMondayIndexFromDateKey } from "@/lib/constants/tasks";
import { getDayAndMonthLabels } from "@/lib/date-utils";
import { createHomeworkBroadcastAction } from "@/lib/actions/institute-broadcasts";
import {
  remindSingleStudentBroadcastAction,
  sendPersonalStudentPushAction,
  updateStudentRollNoAction,
} from "@/lib/actions/institute-student-actions";
import {
  StudentClockBars,
  StudentDailyTrendChart,
  StudentFocusDepthCard,
  StudentMomentumGaugeSvg,
  StudentSubjectDonutChart,
  StudentTestTrajectoryChart,
  StudentWeekdayBarChart,
} from "@/components/institute/student-report-charts";
import type {
  HeatmapDayItem,
  InstituteStudentReportData,
  SubjectMatrixStatus,
} from "@/lib/queries/institute-student-report";
import type { SubjectColor, TaskPriority } from "@/types";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const AVATAR_STYLES: Record<SubjectColor, string> = {
  violet:
    "border-violet-400/50 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-100 shadow-[0_0_24px_rgba(139,92,246,0.45)]",
  cyan: "border-cyan-400/50 bg-gradient-to-br from-cyan-500/35 to-sky-600/25 text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.4)]",
  emerald:
    "border-emerald-400/50 bg-gradient-to-br from-emerald-500/35 to-teal-600/25 text-emerald-100 shadow-[0_0_24px_rgba(52,211,153,0.4)]",
  amber:
    "border-amber-400/50 bg-gradient-to-br from-amber-500/35 to-orange-600/25 text-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.4)]",
  rose: "border-rose-400/50 bg-gradient-to-br from-rose-500/35 to-pink-600/25 text-rose-100 shadow-[0_0_24px_rgba(244,63,94,0.4)]",
  blue: "border-blue-400/50 bg-gradient-to-br from-blue-500/35 to-indigo-600/25 text-blue-100 shadow-[0_0_24px_rgba(59,130,246,0.4)]",
};

const HEATMAP_LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "border-white/[0.06] bg-white/[0.035] hover:border-white/25",
  1: "border-violet-400/30 bg-violet-500/25 hover:border-violet-300/60",
  2: "border-violet-400/50 bg-violet-500/50 hover:border-violet-200/80",
  3: "border-cyan-400/60 bg-cyan-500/55 shadow-[0_0_8px_rgba(34,211,238,0.28)] hover:border-cyan-200",
  4: "border-cyan-200/75 bg-gradient-to-br from-cyan-400 to-violet-400 shadow-[0_0_12px_rgba(34,211,238,0.55)] hover:border-white",
};

const MATRIX_STATUS_META: Record<
  SubjectMatrixStatus,
  { label: string; badgeClass: string; desc: string }
> = {
  blind_spot: {
    label: "Blind Spot",
    badgeClass: "border-rose-400/45 bg-rose-500/15 text-rose-200",
    desc: "< 90m focus & < 50% readiness",
  },
  surface_ticking: {
    label: "Surface Ticking",
    badgeClass: "border-amber-400/45 bg-amber-500/15 text-amber-200",
    desc: "75%+ checked with < 60m focus",
  },
  needs_practice: {
    label: "Needs Practice",
    badgeClass: "border-violet-400/45 bg-violet-500/15 text-violet-200",
    desc: "3h+ study yet < 50% readiness",
  },
  stronghold: {
    label: "Stronghold",
    badgeClass: "border-emerald-400/45 bg-emerald-500/15 text-emerald-200",
    desc: "Consistent hours & strong readiness",
  },
  steady: {
    label: "Steady",
    badgeClass: "border-cyan-400/40 bg-cyan-500/15 text-cyan-200",
    desc: "Balanced progress",
  },
};

const PUSH_PRESETS = [
  {
    chip: "🌟 Great consistency this week!",
    title: "Keep up the momentum!",
    message:
      "Great consistency with your self-study hours this week. Keep going strong!",
  },
  {
    chip: "⏰ Reminder: Complete pending homework",
    title: "Homework Check-In",
    message:
      "Quick reminder to finish your pending coaching homework and mark it done in StudyOS Tasks.",
  },
  {
    chip: "📚 Revise weak test chapters today",
    title: "Test Revision Focus",
    message:
      "Spend an extra Focus block today revising your upcoming coaching test chapters.",
  },
];

function formatDuration(minutes: number): string {
  if (minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function StudentReportView({
  report,
}: {
  report: InstituteStudentReportData;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const { student, institute, batches, metrics, diagnosticInsights } = report;

  // Roll Number Inline Edit state
  const [editingRoll, setEditingRoll] = React.useState(false);
  const [rollDraft, setRollDraft] = React.useState(student.rollNo ?? "");
  const [isSavingRoll, setIsSavingRoll] = React.useState(false);

  // Copy Parent Report state
  const [copiedParentReport, setCopiedParentReport] = React.useState(false);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Heatmap Tooltip Inspection state
  const [selectedDay, setSelectedDay] = React.useState<HeatmapDayItem | null>(
    () => report.heatmap90d[report.heatmap90d.length - 1] ?? null,
  );

  // Assignment & Test log tab + inline reminder / expanded chapters state
  const [logTab, setLogTab] = React.useState<"all" | "homework" | "tests">(
    "all",
  );
  const [remindingBroadcastId, setRemindingBroadcastId] = React.useState<
    string | null
  >(null);
  const [expandedTestIds, setExpandedTestIds] = React.useState<
    Record<string, boolean>
  >({});

  // 1-on-1 Assign Homework Modal state
  const [hwModalOpen, setHwModalOpen] = React.useState(false);
  const [hwType, setHwType] = React.useState<"homework" | "routine">(
    "homework",
  );
  const [hwTitle, setHwTitle] = React.useState("");
  const [hwSubject, setHwSubject] = React.useState(
    institute.subjects[0] ?? batches[0]?.subjectName ?? "",
  );
  const [hwDescription, setHwDescription] = React.useState("");
  const [hwPriority, setHwPriority] = React.useState<TaskPriority>("medium");
  const [hwDueDate, setHwDueDate] = React.useState("");
  const [hwRepeatDays, setHwRepeatDays] = React.useState<number[]>([
    0, 1, 2, 3, 4, 5,
  ]);
  const [hwSaving, setHwSaving] = React.useState(false);
  const [hwError, setHwError] = React.useState<string | null>(null);

  // Personal Push Modal state
  const [pushModalOpen, setPushModalOpen] = React.useState(false);
  const [pushTitle, setPushTitle] = React.useState("");
  const [pushMessage, setPushMessage] = React.useState("");
  const [pushSending, setPushSending] = React.useState(false);
  const [pushError, setPushError] = React.useState<string | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const initials =
    student.fullName
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "ST";

  // Align leading empty cells + compute month headers above columns
  const leadingEmptyDays = React.useMemo(() => {
    const firstDate = report.heatmap90d[0]?.date;
    return firstDate ? getMondayIndexFromDateKey(firstDate) : 0;
  }, [report.heatmap90d]);

  const heatmapWeekColumns = React.useMemo(() => {
    const cells: Array<HeatmapDayItem | null> = [
      ...Array.from({ length: leadingEmptyDays }, () => null),
      ...report.heatmap90d,
    ];
    const cols: Array<{ monthLabel: string }> = [];
    let lastMonth = "";
    for (let colStart = 0; colStart < cells.length; colStart += 7) {
      const slice = cells.slice(colStart, colStart + 7);
      const firstReal = slice.find((c): c is HeatmapDayItem => c !== null);
      let label = "";
      if (firstReal) {
        const monthShort =
          getDayAndMonthLabels(firstReal.date).fullDateLabel.split(" ")[0] ?? "";
        if (monthShort && monthShort !== lastMonth) {
          label = monthShort;
          lastMonth = monthShort;
        }
      }
      cols.push({ monthLabel: label });
    }
    return cols;
  }, [leadingEmptyDays, report.heatmap90d]);

  const handleCopyParentReport = async () => {
    const lines = [
      `*${institute.name} — Student Progress Report*`,
      `Student: ${student.fullName}${student.rollNo ? ` (Roll #${student.rollNo})` : ""}${student.className ? ` • ${student.className}` : ""}`,
      ``,
      `• *7-Day Self-Study:* ${formatDuration(metrics.focusMinutes7d)}`,
      `• *30-Day Self-Study:* ${formatDuration(metrics.focusMinutes30d)} (${metrics.activeDays30d}/${student.effectiveDays30d} active days)`,
      `• *Active Streak:* ${metrics.currentStreakDays} day(s) (Best: ${metrics.longestStreak90d}d)`,
      `• *Homework Completion:* ${metrics.homeworkCompletionRate !== null ? `${metrics.homeworkCompletionRate}% (${metrics.completedHomeworkCount}/${metrics.totalHomeworkCount} done)` : "No assignments yet"}`,
      `• *Avg Test Readiness:* ${metrics.avgTestReadiness !== null ? `${metrics.avgTestReadiness}% (${metrics.testCount} test${metrics.testCount === 1 ? "" : "s"})` : "No tests scheduled"}`,
      ``,
      `✅ *Strength:* ${diagnosticInsights.strength}`,
      `⚠️ *Focus Watchout:* ${diagnosticInsights.bottleneck}`,
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedParentReport(true);
      showToast(
        "Parent WhatsApp summary copied to clipboard!",
        "success",
      );
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(
        () => setCopiedParentReport(false),
        2500,
      );
    } catch {
      showToast("Could not access clipboard.", "error");
    }
  };

  const handleSaveRollNo = async () => {
    if (isSavingRoll) return;
    setIsSavingRoll(true);
    try {
      const res = await updateStudentRollNoAction({
        studentId: student.studentId,
        rollNo: rollDraft,
      });
      if (!res.success) {
        showToast(res.error ?? "Failed to update roll number.", "error");
      } else {
        setEditingRoll(false);
        showToast(res.message ?? "Roll number updated.", "success");
        router.refresh();
      }
    } catch {
      showToast("Network error while updating roll number.", "error");
    } finally {
      setIsSavingRoll(false);
    }
  };

  const openHwModal = (prefill?: { subject?: string; title?: string }) => {
    setHwType("homework");
    setHwTitle(prefill?.title ?? "");
    setHwSubject(
      prefill?.subject ?? institute.subjects[0] ?? batches[0]?.subjectName ?? "",
    );
    setHwDescription("");
    setHwPriority("medium");
    setHwDueDate("");
    setHwRepeatDays([0, 1, 2, 3, 4, 5]);
    setHwError(null);
    setHwModalOpen(true);
  };

  const handleAssign1on1Homework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hwSaving) return;

    setHwError(null);
    setHwSaving(true);
    try {
      const res = await createHomeworkBroadcastAction({
        type: hwType,
        title: hwTitle,
        subjectName: hwSubject,
        description: hwDescription,
        priority: hwPriority,
        dueDate: hwType === "homework" ? hwDueDate : undefined,
        repeatDays: hwType === "routine" ? hwRepeatDays : undefined,
        targetMode: "selected",
        selectedStudentIds: [student.studentId],
      });

      if (!res.success) {
        setHwError(res.error ?? "Unable to assign 1-on-1 homework.");
      } else {
        setHwModalOpen(false);
        showToast(
          `1-on-1 assignment pushed to ${student.fullName}!`,
          "success",
        );
        router.refresh();
      }
    } catch {
      setHwError("Network error while pushing assignment.");
    } finally {
      setHwSaving(false);
    }
  };

  const openPushModal = () => {
    setPushTitle("");
    setPushMessage("");
    setPushError(null);
    setPushModalOpen(true);
  };

  const handleSendPersonalPush = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pushSending) return;

    setPushError(null);
    setPushSending(true);
    try {
      const res = await sendPersonalStudentPushAction({
        studentId: student.studentId,
        title: pushTitle,
        message: pushMessage,
      });

      if (!res.success) {
        setPushError(res.error ?? "Failed to send push notification.");
      } else {
        setPushModalOpen(false);
        showToast(res.message ?? "Personal push notification sent!", "success");
      }
    } catch {
      setPushError("Network error while sending push alert.");
    } finally {
      setPushSending(false);
    }
  };

  const handleInlineBroadcastRemind = async (broadcastId: string) => {
    if (remindingBroadcastId) return;
    setRemindingBroadcastId(broadcastId);
    try {
      const res = await remindSingleStudentBroadcastAction({
        studentId: student.studentId,
        broadcastId,
      });
      if (res.success) {
        showToast(
          res.message ?? "Reminder sent to student's device!",
          "success",
        );
      } else {
        showToast(res.error ?? "Failed to send reminder.", "error");
      }
    } catch {
      showToast("Network error while sending reminder.", "error");
    } finally {
      setRemindingBroadcastId(null);
    }
  };

  const toggleRepeatDay = (dayIdx: number) => {
    setHwRepeatDays((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b),
    );
  };

  const toggleTestChapters = (broadcastId: string) => {
    setExpandedTestIds((prev) => ({
      ...prev,
      [broadcastId]: !prev[broadcastId],
    }));
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar (Hidden when printing) */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center print:hidden">
        <Link
          href="/institute/students"
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 transition-colors hover:border-violet-400/40 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Students</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyParentReport}
            className="inline-flex h-9 items-center gap-1.5 rounded-2xl border border-emerald-400/35 bg-emerald-500/12 px-3.5 text-xs font-semibold text-emerald-100 transition-colors hover:bg-emerald-500/20 cursor-pointer"
          >
            {copiedParentReport ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>
              {copiedParentReport
                ? "Copied Report"
                : "Copy Parent WhatsApp Report"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.05] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/45 hover:text-white cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-slate-300" />
            <span>Print Report</span>
          </button>

          <button
            type="button"
            onClick={() => openHwModal()}
            className="inline-flex h-9 items-center gap-1.5 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-3.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.45)] hover:scale-[1.02] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Assign 1-on-1 Homework</span>
          </button>

          <button
            type="button"
            onClick={openPushModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-2xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 text-xs font-semibold text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.2)] hover:bg-cyan-500/25 cursor-pointer"
          >
            <BellRing className="h-3.5 w-3.5" />
            <span>Send Personal Push</span>
          </button>
        </div>
      </div>

      {/* Hero Identity Card + Composite Momentum Gauge */}
      <section className="glass-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-400/70 to-transparent"
        />

        <div className="flex flex-col justify-between gap-6 xl:flex-row xl:items-center">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div
              className={cn(
                "flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border text-xl font-bold tracking-tight",
                AVATAR_STYLES[student.avatarColor],
              )}
            >
              {initials}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {student.fullName}
                </h1>

                {student.className && (
                  <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">
                    {student.className}
                  </span>
                )}

                {student.streamOrBoard && (
                  <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
                    {student.streamOrBoard}
                  </span>
                )}

                {/* Inline Editable Roll No */}
                {editingRoll ? (
                  <div className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/45 bg-[#0e1529] px-2 py-0.5">
                    <input
                      type="text"
                      value={rollDraft}
                      onChange={(e) => setRollDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSaveRollNo();
                        } else if (e.key === "Escape") {
                          setEditingRoll(false);
                          setRollDraft(student.rollNo ?? "");
                        }
                      }}
                      placeholder="Roll No"
                      maxLength={40}
                      autoFocus
                      className="h-6 w-24 bg-transparent font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isSavingRoll}
                      onClick={handleSaveRollNo}
                      aria-label="Save roll number"
                      className="rounded p-0.5 text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      {isSavingRoll ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isSavingRoll}
                      onClick={() => {
                        setEditingRoll(false);
                        setRollDraft(student.rollNo ?? "");
                      }}
                      aria-label="Cancel roll number edit"
                      className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setRollDraft(student.rollNo ?? "");
                      setEditingRoll(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 font-mono text-[11px] text-slate-200 transition-colors hover:border-cyan-400/45 hover:text-white cursor-pointer"
                  >
                    <span>
                      {student.rollNo ? `Roll #${student.rollNo}` : "+ Roll No"}
                    </span>
                    <Pencil className="h-2.5 w-2.5 text-slate-400" />
                  </button>
                )}

                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/12 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                  <Flame className="h-3 w-3 text-amber-300" />
                  {metrics.currentStreakDays}d Streak
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                {student.schoolName && (
                  <span className="inline-flex items-center gap-1.5">
                    <School className="h-3.5 w-3.5 text-cyan-300" />
                    {student.schoolName}
                  </span>
                )}
                <span>
                  Joined {student.daysSinceJoined}d ago via{" "}
                  <span className="font-medium text-slate-200">
                    {student.connectedVia === "invite_link"
                      ? "Invite Link"
                      : "Student Sync Key"}
                  </span>
                </span>
              </div>

              {batches.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {batches.map((b) => (
                    <span
                      key={b.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/12 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200"
                    >
                      <CalendarRange className="h-3 w-3 text-cyan-300" />
                      {b.name} &bull; {b.subjectName}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Composite Momentum Index Gauge + Peer Benchmark */}
          <StudentMomentumGaugeSvg
            score={metrics.momentumScore}
            label={metrics.momentumLabel}
            weightsSummary={metrics.momentumWeightsSummary}
            peerBenchmark={report.peerBenchmark}
          />
        </div>
      </section>

      {/* Diagnostic Teacher Action Brief Strip */}
      <section className="glass-subcard rounded-2xl border border-white/[0.1] p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <Sparkles className="h-3 w-3" />
                <span>Verified Strength</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">
                {diagnosticInsights.strength}
              </p>
            </div>

            <div
              className={cn(
                "rounded-xl border px-3.5 py-2.5",
                diagnosticInsights.hasCriticalRisk
                  ? "border-rose-400/30 bg-rose-500/[0.08]"
                  : "border-cyan-400/25 bg-cyan-500/[0.07]",
              )}
            >
              <div
                className={cn(
                  "flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider",
                  diagnosticInsights.hasCriticalRisk
                    ? "text-rose-300"
                    : "text-cyan-300",
                )}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>Bottleneck &amp; Watchout</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">
                {diagnosticInsights.bottleneck}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              openHwModal({
                subject: diagnosticInsights.suggestedAction.defaultSubject,
                title: diagnosticInsights.suggestedAction.defaultTitle,
              })
            }
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/25 lg:self-center cursor-pointer print:hidden"
          >
            <Target className="h-3.5 w-3.5 text-cyan-300" />
            <span>{diagnosticInsights.suggestedAction.label}</span>
          </button>
        </div>
      </section>

      {/* 4 Glass KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              7-Day Self-Study
            </span>
            <Clock className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {formatDuration(metrics.focusMinutes7d)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {report.peerBenchmark.hasPeers ? (
              <>
                Batch avg:{" "}
                <span className="font-mono text-cyan-200">
                  {formatDuration(report.peerBenchmark.batchAvgFocusMinutes7d)}
                </span>
              </>
            ) : (
              "90d total: " + formatDuration(metrics.focusMinutes90d)
            )}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              30-Day Self-Study
            </span>
            <Sparkles className="h-4 w-4 text-violet-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {formatDuration(metrics.focusMinutes30d)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {metrics.activeDays30d}/{student.effectiveDays30d} active days &bull;{" "}
            {metrics.totalSessions30d} sessions
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Homework Completion
            </span>
            <ClipboardCheck className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {metrics.homeworkCompletionRate !== null
              ? `${metrics.homeworkCompletionRate}%`
              : "No tasks"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {metrics.totalHomeworkCount > 0
              ? `${metrics.completedHomeworkCount}/${metrics.totalHomeworkCount} actionable tasks done`
              : "Assign 1-on-1 or batch tasks"}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Avg Test Readiness
            </span>
            <GraduationCap className="h-4 w-4 text-amber-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {metrics.avgTestReadiness !== null
              ? `${metrics.avgTestReadiness}%`
              : "No tests"}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {metrics.testCount > 0
              ? `Across ${metrics.testCount} coaching test${metrics.testCount === 1 ? "" : "s"}`
              : "No tests pushed yet"}
          </p>
        </div>
      </div>

      {/* Primary Graphs Row (7 Cols Trend + 5 Cols Subject Donut) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <StudentDailyTrendChart series={report.dailyTrend30d} />
        </section>

        <section className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <StudentSubjectDonutChart
            items={report.subjectFocus30d}
            totalMinutes30d={metrics.focusMinutes30d}
          />
        </section>
      </div>

      {/* Subject Effort vs Exam Readiness Diagnostic Matrix */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-cyan-300" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Subject Effort vs. Exam Readiness Diagnostic Matrix
              </h2>
              <p className="text-xs text-slate-400">
                Cross-references 30-day self-study hours with synced coaching test chapter readiness
              </p>
            </div>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            {report.subjectMatrix.length} tracked subject
            {report.subjectMatrix.length === 1 ? "" : "s"}
          </span>
        </div>

        {report.subjectMatrix.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-400">
            Subject cross-diagnostics will populate once focus blocks or coaching tests exist for this student.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {report.subjectMatrix.map((row) => {
              const meta = MATRIX_STATUS_META[row.status];
              const isActionableGap =
                row.status === "blind_spot" ||
                row.status === "surface_ticking" ||
                row.status === "needs_practice";

              return (
                <div
                  key={row.subjectName}
                  className="glass-subcard flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-bold text-white">
                        {row.subjectName}
                      </h3>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                          meta.badgeClass,
                        )}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {meta.desc}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2">
                      <p className="text-[10px] text-slate-400">30d Focus</p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-cyan-200">
                        {formatDuration(row.minutes30d)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2">
                      <p className="text-[10px] text-slate-400">
                        Test Readiness
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-white">
                        {row.testReadiness !== null
                          ? `${row.testReadiness}%`
                          : "—"}
                        {row.chaptersTotal > 0 && (
                          <span className="ml-1 text-[10px] font-normal text-slate-400">
                            ({row.chaptersDone}/{row.chaptersTotal})
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {isActionableGap && (
                    <button
                      type="button"
                      onClick={() =>
                        openHwModal({
                          subject: row.subjectName,
                          title: `${row.subjectName} Focused Practice Sheet`,
                        })
                      }
                      className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 text-[11px] font-semibold text-violet-100 transition-colors hover:bg-violet-500/25 cursor-pointer print:hidden"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Assign {row.subjectName} Drill</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Behavioral & Focus Depth Row (4 + 4 + 4) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-4">
          <StudentWeekdayBarChart
            days={report.weekdayBreakdown30d}
            weekdayVsWeekendShare={report.weekdayVsWeekendShare}
          />
        </section>

        <section className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-4">
          <StudentClockBars
            slots={report.timeSlotBreakdown30d}
            chronotypeLabel={report.chronotypeLabel}
          />
        </section>

        <section className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-4">
          <StudentFocusDepthCard quality={report.sessionQuality30d} />
        </section>
      </div>

      {/* 90-Day Study Consistency Heatmap */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-bold text-white">
              90-Day Study Consistency Heatmap
            </h2>
            <p className="text-xs text-slate-400">
              {metrics.activeDays90d}/{student.effectiveDays90d} active study days &bull; Best Streak:{" "}
              {metrics.longestStreak90d}d (&ge;15m/day)
            </p>
          </div>

          {selectedDay && (
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-1.5 font-mono text-[11px] text-cyan-200">
              {selectedDay.label}:{" "}
              <span className="font-bold text-white">
                {selectedDay.minutes > 0
                  ? formatDuration(selectedDay.minutes)
                  : "No focus logged"}
              </span>
            </div>
          )}
        </div>

        <div className="mt-4 overflow-x-auto pb-2">
          <div className="inline-block">
            {/* Month Labels */}
            <div className="mb-1.5 flex gap-1.5 pl-8">
              {heatmapWeekColumns.map((col, idx) => (
                <span
                  key={`month-${idx}`}
                  className="w-4 shrink-0 text-[9.5px] font-semibold text-slate-400"
                >
                  {col.monthLabel}
                </span>
              ))}
            </div>

            <div className="inline-flex gap-2">
              <div className="grid grid-rows-7 gap-1.5 pr-1 text-[10px] text-slate-500">
                {DAY_LABELS.map((d, idx) => (
                  <span key={d} className="flex h-4 items-center leading-none">
                    {idx % 2 === 0 ? d : ""}
                  </span>
                ))}
              </div>

              <div className="grid grid-flow-col grid-rows-7 gap-1.5">
                {Array.from({ length: leadingEmptyDays }).map((_, i) => (
                  <span key={`pad-${i}`} className="h-4 w-4" aria-hidden="true" />
                ))}

                {report.heatmap90d.map((day) => {
                  const isActiveSelected = selectedDay?.date === day.date;
                  return (
                    <button
                      key={day.date}
                      type="button"
                      onMouseEnter={() => setSelectedDay(day)}
                      onFocus={() => setSelectedDay(day)}
                      onClick={() => setSelectedDay(day)}
                      title={`${day.label}: ${formatDuration(day.minutes)}`}
                      aria-label={`${day.label}: ${day.minutes} minutes`}
                      className={cn(
                        "h-4 w-4 rounded-[4px] border transition-all cursor-pointer",
                        HEATMAP_LEVEL_CLASSES[day.level],
                        isActiveSelected && "ring-1 ring-white/80",
                      )}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[11px] text-slate-400">
          <span>Daily intensity levels</span>
          <div className="flex items-center gap-1.5">
            <span>Less</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={cn(
                  "h-3 w-3 rounded-[3px] border",
                  HEATMAP_LEVEL_CLASSES[lvl],
                )}
              />
            ))}
            <span>More (&gt;4h)</span>
          </div>
        </div>
      </section>

      {/* Test Trajectory & Interactive Institute Assignments Log */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-bold text-white">
              Test Trajectory &amp; Institute Assignments Log
            </h2>
            <p className="text-xs text-slate-400">
              Chronological syllabus progression &amp; tasks assigned by {institute.name}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/[0.08] bg-[#090e1c] p-1 print:hidden">
            {(
              [
                {
                  id: "all",
                  label: `All (${report.homeworkHistory.length + report.testHistory.length})`,
                },
                {
                  id: "homework",
                  label: `Homework (${report.homeworkHistory.length})`,
                },
                {
                  id: "tests",
                  label: `Tests (${report.testHistory.length})`,
                },
              ] as const
            ).map((tab) => {
              const active = logTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLogTab(tab.id)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all cursor-pointer",
                    active
                      ? "bg-gradient-to-r from-violet-600/80 to-indigo-600/80 text-white"
                      : "text-slate-400 hover:text-white",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chronological Test Trajectory Chart */}
        {logTab !== "homework" && (
          <div className="mt-4">
            <StudentTestTrajectoryChart series={report.testReadinessSeries} />
          </div>
        )}

        <div className="mt-5 space-y-4">
          {logTab !== "tests" && (
            <div className="space-y-2.5">
              {logTab === "all" && report.homeworkHistory.length > 0 && (
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Homework &amp; Daily Routines
                </h3>
              )}
              {report.homeworkHistory.length === 0 ? (
                logTab === "homework" ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No coaching homework or routines assigned to{" "}
                    {student.fullName} yet.
                  </p>
                ) : null
              ) : (
                report.homeworkHistory.map((hw) => {
                  const canRemind =
                    hw.status === "pending" &&
                    (hw.type !== "routine" || hw.isScheduledToday);
                  const isOffDay =
                    hw.type === "routine" &&
                    !hw.isScheduledToday &&
                    hw.status === "pending";

                  return (
                    <div
                      key={hw.broadcastId}
                      className="glass-subcard flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                            {hw.subjectName}
                          </span>
                          {hw.type === "routine" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                              <Repeat className="h-3 w-3" />
                              Daily Routine
                            </span>
                          )}
                          {hw.dueDate && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                              <Calendar className="h-3 w-3" />
                              Due {hw.dueDate}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-white">
                          {hw.title}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                        {canRemind && (
                          <button
                            type="button"
                            disabled={remindingBroadcastId === hw.broadcastId}
                            onClick={() =>
                              handleInlineBroadcastRemind(hw.broadcastId)
                            }
                            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-60 cursor-pointer print:hidden"
                          >
                            {remindingBroadcastId === hw.broadcastId ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Send className="h-3 w-3" />
                            )}
                            <span>Remind</span>
                          </button>
                        )}

                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold",
                            hw.status === "completed"
                              ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                              : isOffDay
                                ? "border-white/15 bg-white/[0.04] text-slate-300"
                                : "border-amber-400/35 bg-amber-500/15 text-amber-200",
                          )}
                        >
                          {hw.status === "completed" ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                          {hw.status === "completed"
                            ? "Completed"
                            : isOffDay
                              ? "Off Day Today"
                              : "Pending"}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {logTab !== "homework" && (
            <div className="space-y-2.5">
              {logTab === "all" && report.testHistory.length > 0 && (
                <h3 className="pt-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Coaching Tests &amp; Chapter Checklist
                </h3>
              )}
              {report.testHistory.length === 0 ? (
                logTab === "tests" ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No coaching tests scheduled for {student.fullName} yet.
                  </p>
                ) : null
              ) : (
                report.testHistory.map((test) => {
                  const isExpanded = Boolean(expandedTestIds[test.broadcastId]);
                  return (
                    <div
                      key={test.broadcastId}
                      className="glass-subcard rounded-2xl p-4"
                    >
                      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                              {test.subjectName}
                            </span>
                            {test.examDate && (
                              <span className="font-mono text-[11px] text-slate-300">
                                {test.examDate}
                                {test.startTime ? ` • ${test.startTime}` : ""}
                              </span>
                            )}
                            {test.room && (
                              <span className="text-[11px] text-slate-400">
                                {test.room}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-sm font-bold text-white">
                            {test.title}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {test.readinessPercent < 50 && (
                            <button
                              type="button"
                              disabled={
                                remindingBroadcastId === test.broadcastId
                              }
                              onClick={() =>
                                handleInlineBroadcastRemind(test.broadcastId)
                              }
                              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/25 disabled:opacity-60 cursor-pointer print:hidden"
                            >
                              {remindingBroadcastId === test.broadcastId ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <BellRing className="h-3 w-3" />
                              )}
                              <span>Remind</span>
                            </button>
                          )}

                          <div className="shrink-0 text-left sm:text-right">
                            <span
                              className={cn(
                                "font-mono text-sm font-bold",
                                test.readinessPercent < 50
                                  ? "text-rose-300"
                                  : test.readinessPercent >= 75
                                    ? "text-emerald-300"
                                    : "text-cyan-300",
                              )}
                            >
                              {test.readinessPercent}% Ready
                            </span>
                            <p className="font-mono text-[10px] text-slate-400">
                              {test.chaptersDone}/{test.chaptersTotal} chapters
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            test.readinessPercent < 50
                              ? "bg-gradient-to-r from-rose-500 to-amber-400"
                              : "bg-gradient-to-r from-emerald-400 to-cyan-400",
                          )}
                          style={{ width: `${test.readinessPercent}%` }}
                        />
                      </div>

                      {test.chapters.length > 0 && (
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() =>
                              toggleTestChapters(test.broadcastId)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:text-white cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {isExpanded
                                ? "Hide Chapters"
                                : `Inspect ${test.chapters.length} Chapters`}
                            </span>
                          </button>

                          {isExpanded && (
                            <div className="mt-2.5 flex flex-wrap gap-1.5">
                              {test.chapters.map((ch) => (
                                <span
                                  key={ch.id}
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px]",
                                    ch.done
                                      ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-200"
                                      : "border-white/10 bg-white/[0.03] text-slate-400",
                                  )}
                                >
                                  {ch.done ? (
                                    <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                                  ) : (
                                    <Clock className="h-3 w-3 text-amber-300" />
                                  )}
                                  {ch.title}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {logTab === "all" &&
            report.homeworkHistory.length === 0 &&
            report.testHistory.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-400">
                No institute homework or coaching tests have been pushed to{" "}
                {student.fullName} yet. Use &ldquo;Assign 1-on-1 Homework&rdquo;
                above to get started.
              </p>
            )}
        </div>
      </section>

      {/* Modal 1: Assign 1-on-1 Homework */}
      <Modal
        open={hwModalOpen}
        onClose={() => {
          if (!hwSaving) setHwModalOpen(false);
        }}
        title={`Assign 1-on-1 Practice • ${student.fullName}`}
        description="Creates an instant coaching task directly inside this student's StudyOS Tasks with a push alert."
        className="max-w-lg"
      >
        <form onSubmit={handleAssign1on1Homework} className="space-y-4">
          {hwError && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              {hwError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-[#090e1c] p-1">
            <button
              type="button"
              onClick={() => setHwType("homework")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer",
                hwType === "homework"
                  ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white"
                  : "text-slate-400 hover:text-white",
              )}
            >
              One-Time Homework
            </button>
            <button
              type="button"
              onClick={() => setHwType("routine")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer",
                hwType === "routine"
                  ? "bg-gradient-to-r from-cyan-600 to-violet-600 text-white"
                  : "text-slate-400 hover:text-white",
              )}
            >
              Daily Routine
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Task Title *
              </label>
              <input
                type="text"
                required
                value={hwTitle}
                onChange={(e) => setHwTitle(e.target.value)}
                placeholder="e.g. Solve 20 Rotational Motion PYQs"
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Subject *
              </label>
              <input
                type="text"
                required
                value={hwSubject}
                onChange={(e) => setHwSubject(e.target.value)}
                placeholder="e.g. Physics"
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={hwDescription}
              onChange={(e) => setHwDescription(e.target.value)}
              placeholder="Any specific workbook or formula revision focus..."
              maxLength={900}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Priority
              </label>
              <div className="flex gap-1.5">
                {(["low", "medium", "high"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setHwPriority(lvl)}
                    className={cn(
                      "flex-1 rounded-xl border px-2.5 py-2 text-xs font-semibold capitalize cursor-pointer",
                      hwPriority === lvl
                        ? "border-violet-400/50 bg-violet-500/20 text-white"
                        : "border-white/10 bg-white/[0.04] text-slate-400",
                    )}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {hwType === "homework" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Due Date (Optional)
                </label>
                <input
                  type="date"
                  value={hwDueDate}
                  onChange={(e) => setHwDueDate(e.target.value)}
                  className="h-9 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
                />
              </div>
            )}
          </div>

          {hwType === "routine" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Repeat Schedule
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DAY_LABELS.map((day, idx) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleRepeatDay(idx)}
                    className={
                      hwRepeatDays.includes(idx)
                        ? "rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        : "rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-400 cursor-pointer"
                    }
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={hwSaving}
              onClick={() => setHwModalOpen(false)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={hwSaving}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {hwSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Push 1-on-1 Homework</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Send Personal Push Note */}
      <Modal
        open={pushModalOpen}
        onClose={() => {
          if (!pushSending) setPushModalOpen(false);
        }}
        title={`Send Personal Push • ${student.fullName}`}
        description="Delivers an instant Web Push lock-screen notification + in-app alert directly to this student."
        className="max-w-lg"
      >
        <form onSubmit={handleSendPersonalPush} className="space-y-4">
          {pushError && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              {pushError}
            </div>
          )}

          <div>
            <p className="mb-2 text-[11px] font-medium text-slate-400">
              Quick-Fill Preset Messages
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PUSH_PRESETS.map((preset) => (
                <button
                  key={preset.chip}
                  type="button"
                  onClick={() => {
                    setPushTitle(preset.title);
                    setPushMessage(preset.message);
                  }}
                  className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-200 transition-colors hover:bg-cyan-500/20 cursor-pointer"
                >
                  {preset.chip}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Notification Title *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={pushTitle}
              onChange={(e) => setPushTitle(e.target.value)}
              placeholder="e.g. Quick Feedback on Physics Focus"
              className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Personal Message *
            </label>
            <textarea
              rows={3}
              required
              maxLength={500}
              value={pushMessage}
              onChange={(e) => setPushMessage(e.target.value)}
              placeholder="Write your personalized encouragement, reminder, or study tip..."
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={pushSending}
              onClick={() => setPushModalOpen(false)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pushSending}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-cyan-400/45 bg-gradient-to-r from-cyan-600 to-violet-600 px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {pushSending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <BellRing className="h-3.5 w-3.5" />
              )}
              <span>Send Push Now</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
