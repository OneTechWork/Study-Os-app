"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Loader2,
  Plus,
  Repeat,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import type { TaskPriority } from "@/types";
import type { BroadcastTargetMode } from "@/lib/institute/sync-helpers";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";
import { TargetAudiencePicker } from "@/components/institute/target-audience-picker";
import {
  createHomeworkBroadcastAction,
  deleteInstituteBroadcastAction,
  remindPendingHomeworkAction,
} from "@/lib/actions/institute-broadcasts";
import type {
  HomeworkBroadcastItem,
  InstituteHomeworkData,
} from "@/lib/queries/institute-broadcasts";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const PRIORITY_STYLES: Record<
  TaskPriority,
  { label: string; badgeClass: string; pillActiveClass: string }
> = {
  low: {
    label: "Low",
    badgeClass: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
    pillActiveClass:
      "border-emerald-400/50 bg-emerald-500/20 text-emerald-100",
  },
  medium: {
    label: "Medium",
    badgeClass: "border-amber-400/35 bg-amber-500/15 text-amber-200",
    pillActiveClass: "border-amber-400/50 bg-amber-500/20 text-amber-100",
  },
  high: {
    label: "High",
    badgeClass: "border-rose-400/35 bg-rose-500/15 text-rose-200",
    pillActiveClass: "border-rose-400/50 bg-rose-500/20 text-rose-100",
  },
};

function formatRepeatDaysBadge(days: number[] | null): string {
  if (!days || days.length === 0) return "Daily Routine";
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return "Daily Routine (Every Day)";
  if (
    sorted.length === 6 &&
    sorted[0] === 0 &&
    sorted[5] === 5
  ) {
    return "Daily Routine (Mon–Sat)";
  }
  if (
    sorted.length === 5 &&
    sorted[0] === 0 &&
    sorted[4] === 4
  ) {
    return "Daily Routine (Mon–Fri)";
  }
  return `Daily Routine (${sorted.map((d) => DAY_LABELS[d] ?? "").join(", ")})`;
}

function formatCompletedTime(iso: string | null): string {
  if (!iso) return "Completed";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Completed";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function InstituteHomeworkManager({
  data,
}: {
  data: InstituteHomeworkData;
}) {
  const router = useRouter();
  const { showToast } = useToast();

  const [filterType, setFilterType] = React.useState<
    "all" | "homework" | "routine"
  >("all");
  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>(
    {},
  );
  const [remindingId, setRemindingId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<HomeworkBroadcastItem | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Assign Modal state
  const [modalOpen, setModalOpen] = React.useState(false);
  const [assignType, setAssignType] = React.useState<"homework" | "routine">(
    "homework",
  );
  const [title, setTitle] = React.useState("");
  const [subjectName, setSubjectName] = React.useState(
    data.institute.subjects[0] ?? "",
  );
  const [description, setDescription] = React.useState("");
  const [priority, setPriority] = React.useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = React.useState("");
  const [repeatDays, setRepeatDays] = React.useState<number[]>([
    0, 1, 2, 3, 4, 5,
  ]);
  const [targetMode, setTargetMode] =
    React.useState<BroadcastTargetMode>("all");
  const [batchId, setBatchId] = React.useState(data.batches[0]?.id ?? "");
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<string[]>(
    [],
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const openModal = () => {
    setAssignType("homework");
    setTitle("");
    setSubjectName(data.institute.subjects[0] ?? "");
    setDescription("");
    setPriority("medium");
    setDueDate("");
    setRepeatDays([0, 1, 2, 3, 4, 5]);
    setTargetMode("all");
    setBatchId(data.batches[0]?.id ?? "");
    setSelectedStudentIds([]);
    setFormError(null);
    setModalOpen(true);
  };

  const toggleRepeatDay = (dayIdx: number) => {
    setRepeatDays((prev) =>
      prev.includes(dayIdx)
        ? prev.filter((d) => d !== dayIdx)
        : [...prev, dayIdx].sort((a, b) => a - b),
    );
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormError(null);
    setIsSubmitting(true);
    try {
      const res = await createHomeworkBroadcastAction({
        type: assignType,
        title,
        subjectName,
        description,
        priority,
        dueDate: assignType === "homework" ? dueDate : undefined,
        repeatDays: assignType === "routine" ? repeatDays : undefined,
        targetMode,
        batchId: targetMode === "batch" ? batchId : null,
        selectedStudentIds:
          targetMode === "selected" ? selectedStudentIds : undefined,
      });

      if (!res.success) {
        setFormError(res.error ?? "Unable to push homework.");
      } else {
        setModalOpen(false);
        showToast(res.message ?? "Broadcast pushed!", "success");
        router.refresh();
      }
    } catch {
      setFormError("Network error while broadcasting assignment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemindPending = async (broadcast: HomeworkBroadcastItem) => {
    if (remindingId || broadcast.pendingCount === 0) return;
    setRemindingId(broadcast.id);
    try {
      const res = await remindPendingHomeworkAction(broadcast.id);
      if (res.success) {
        showToast(res.message ?? "Reminder sent!", "success");
      } else {
        showToast(res.error ?? "Failed to send reminder.", "error");
      }
    } catch {
      showToast("Network error while sending reminders.", "error");
    } finally {
      setRemindingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deletingId) return;
    setDeletingId(deleteTarget.id);
    try {
      const res = await deleteInstituteBroadcastAction(deleteTarget.id);
      if (res.success) {
        showToast(res.message ?? "Broadcast deleted.", "success");
        setDeleteTarget(null);
        router.refresh();
      } else {
        showToast(res.error ?? "Failed to delete broadcast.", "error");
      }
    } catch {
      showToast("Network error while deleting broadcast.", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const visibleBroadcasts = React.useMemo(() => {
    if (filterType === "all") return data.broadcasts;
    return data.broadcasts.filter((b) => b.type === filterType);
  }, [data.broadcasts, filterType]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Homework &amp; Daily Routine Broadcaster
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Push one-time homework or auto-resetting daily routines straight into
            students&apos; StudyOS Tasks with instant submission tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.5)] hover:scale-[1.02] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Assign Homework</span>
        </button>
      </div>

      {/* Top KPI Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Total Broadcasts
            </span>
            <ClipboardCheck className="h-4 w-4 text-violet-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {data.kpis.totalBroadcasts}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Active homework &amp; daily routines
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Overall Submission Rate
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {data.kpis.overallSubmissionRate}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Live sync from student task completions
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Pending Student Submissions
            </span>
            <Clock className="h-4 w-4 text-amber-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {data.kpis.pendingSubmissions}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Across active coaching assignments
          </p>
        </div>
      </div>

      {/* Type Filter Pills */}
      {data.broadcasts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `All (${data.broadcasts.length})` },
              {
                id: "homework",
                label: `One-Time (${data.broadcasts.filter((b) => b.type === "homework").length})`,
              },
              {
                id: "routine",
                label: `Daily Routines (${data.broadcasts.filter((b) => b.type === "routine").length})`,
              },
            ] as const
          ).map((pill) => {
            const active = filterType === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterType(pill.id)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  active
                    ? "border-violet-400/50 bg-violet-500/20 text-white shadow-[0_0_14px_rgba(139,92,246,0.3)]"
                    : "border-white/10 bg-white/[0.04] text-slate-400 hover:text-white",
                )}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Broadcast Tracking Cards */}
      {visibleBroadcasts.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <Send className="mx-auto h-10 w-10 text-violet-300" />
          <h2 className="mt-3 text-base font-bold text-white">
            {data.broadcasts.length === 0
              ? "No Homework Broadcasts Yet"
              : "No Broadcasts Match This Filter"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
            Assign chapter problem sets or recurring daily practice routines and
            watch student completions update live without manual follow-ups.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleBroadcasts.map((broadcast) => {
            const pct =
              broadcast.totalCount > 0
                ? Math.round(
                    (broadcast.completedCount / broadcast.totalCount) * 100,
                  )
                : 0;
            const isExpanded = Boolean(expandedIds[broadcast.id]);
            const priorityMeta = PRIORITY_STYLES[broadcast.priority];
            const audienceLabel =
              broadcast.targetMode === "batch"
                ? broadcast.batchName || "Specific Batch"
                : broadcast.targetMode === "selected"
                  ? `Selected (${broadcast.totalCount})`
                  : "All Students";

            return (
              <section
                key={broadcast.id}
                className="glass-card rounded-3xl p-5 sm:p-6"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1">
                    {/* Badges */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                        {broadcast.subjectName}
                      </span>

                      {broadcast.type === "routine" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                          <Repeat className="h-3 w-3" />
                          {formatRepeatDaysBadge(broadcast.repeatDays)}
                        </span>
                      ) : (
                        <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-semibold text-slate-200">
                          One-Time Homework
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-slate-300">
                        <Users className="h-3 w-3 text-cyan-300" />
                        {audienceLabel}
                      </span>

                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          priorityMeta.badgeClass,
                        )}
                      >
                        {priorityMeta.label} Priority
                      </span>

                      {broadcast.dueDate && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-slate-300">
                          <Calendar className="h-3 w-3 text-amber-300" />
                          Due {broadcast.dueDate}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2.5 text-base font-bold text-white sm:text-lg">
                      {broadcast.title}
                    </h2>
                    {broadcast.description && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                        {broadcast.description}
                      </p>
                    )}
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={
                        broadcast.pendingCount === 0 ||
                        remindingId === broadcast.id
                      }
                      onClick={() => handleRemindPending(broadcast)}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-all cursor-pointer",
                        broadcast.pendingCount === 0
                          ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300 opacity-70 cursor-not-allowed"
                          : "border-cyan-400/40 bg-cyan-500/15 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.2)] hover:bg-cyan-500/25",
                      )}
                    >
                      {remindingId === broadcast.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <BellRing className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {broadcast.pendingCount === 0
                          ? "All Done"
                          : `Remind Pending (${broadcast.pendingCount})`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExpand(broadcast.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 text-xs font-semibold text-slate-200 hover:border-violet-400/40 hover:text-white cursor-pointer"
                    >
                      <span>View Student Status</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === broadcast.id}
                      onClick={() => setDeleteTarget(broadcast)}
                      aria-label={`Delete ${broadcast.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 hover:border-rose-400/40 hover:text-rose-300 cursor-pointer"
                    >
                      {deletingId === broadcast.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Submission Progress Bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      <span className="font-mono font-bold text-white">
                        {broadcast.completedCount}/{broadcast.totalCount}
                      </span>{" "}
                      students completed
                      {broadcast.type === "routine" ? " today" : ""}
                    </span>
                    <span className="font-mono font-bold text-cyan-300">
                      {pct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 via-purple-400 to-cyan-400 transition-all duration-500 shadow-[0_0_12px_rgba(34,211,238,0.5)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Expandable Student Status Drawer */}
                {isExpanded && (
                  <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 md:grid-cols-2">
                    {/* Completed Column */}
                    <div className="glass-subcard rounded-2xl p-4">
                      <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
                        <span className="text-xs font-bold text-emerald-300">
                          Completed ({broadcast.completedStudents.length})
                        </span>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      </div>

                      {broadcast.completedStudents.length === 0 ? (
                        <p className="py-4 text-center text-[11px] text-slate-400">
                          No submissions logged yet.
                        </p>
                      ) : (
                        <div className="mt-3 max-h-52 space-y-2 overflow-y-auto pr-1">
                          {broadcast.completedStudents.map((st) => (
                            <div
                              key={st.studentId}
                              className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] px-3 py-2"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-white">
                                  {st.fullName}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {st.rollNo ? `Roll #${st.rollNo}` : "Student"}
                                  {st.className ? ` • ${st.className}` : ""}
                                </p>
                              </div>
                              <span className="shrink-0 font-mono text-[10px] text-emerald-300">
                                {formatCompletedTime(st.completedAt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Pending Column */}
                    <div className="glass-subcard rounded-2xl p-4">
                      <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
                        <span className="text-xs font-bold text-amber-300">
                          Pending ({broadcast.pendingStudents.length})
                        </span>
                        <Clock className="h-3.5 w-3.5 text-amber-300" />
                      </div>

                      {broadcast.pendingStudents.length === 0 ? (
                        <p className="py-4 text-center text-[11px] text-emerald-300">
                          All targeted students completed this task!
                        </p>
                      ) : (
                        <div className="mt-3 max-h-52 space-y-2 overflow-y-auto pr-1">
                          {broadcast.pendingStudents.map((st) => (
                            <div
                              key={st.studentId}
                              className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-white">
                                  {st.fullName}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {st.rollNo ? `Roll #${st.rollNo}` : "Student"}
                                  {st.className ? ` • ${st.className}` : ""}
                                </p>
                              </div>
                              <span className="shrink-0 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                Pending
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Assign Homework / Routine Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!isSubmitting) setModalOpen(false);
        }}
        title="Assign Homework or Daily Routine"
        description="Immediately adds to targeted students' Tasks and fires push alerts."
        className="max-w-xl"
      >
        <form onSubmit={handleAssign} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              {formError}
            </div>
          )}

          {/* Segmented Toggle: One-Time Homework vs Daily Routine */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/[0.08] bg-[#090e1c] p-1">
            <button
              type="button"
              onClick={() => setAssignType("homework")}
              className={cn(
                "rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer",
                assignType === "homework"
                  ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-[0_0_16px_rgba(139,92,246,0.4)]"
                  : "text-slate-400 hover:text-white",
              )}
            >
              One-Time Homework
            </button>
            <button
              type="button"
              onClick={() => setAssignType("routine")}
              className={cn(
                "rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer",
                assignType === "routine"
                  ? "bg-gradient-to-r from-cyan-600 to-violet-600 text-white shadow-[0_0_16px_rgba(34,211,238,0.35)]"
                  : "text-slate-400 hover:text-white",
              )}
            >
              Auto-Resetting Daily Routine
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  assignType === "routine"
                    ? "e.g. Solve 25 Electrostatics Numericals"
                    : "e.g. Complete HCV Chapter 3 Exercise"
                }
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
                list="institute-subject-options"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Physics"
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
              {data.institute.subjects.length > 0 && (
                <datalist id="institute-subject-options">
                  {data.institute.subjects.map((sub) => (
                    <option key={sub} value={sub} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Description / Instructions
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional instructions, page numbers, or submission notes..."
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
                {(["low", "medium", "high"] as const).map((level) => {
                  const active = priority === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setPriority(level)}
                      className={cn(
                        "flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer",
                        active
                          ? PRIORITY_STYLES[level].pillActiveClass
                          : "border-white/10 bg-white/[0.04] text-slate-400 hover:text-white",
                      )}
                    >
                      {PRIORITY_STYLES[level].label}
                    </button>
                  );
                })}
              </div>
            </div>

            {assignType === "homework" && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Due Date (Optional)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-9 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
                />
              </div>
            )}
          </div>

          {assignType === "routine" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Repeat Schedule (Resets automatically at 12:00 AM)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DAY_LABELS.map((day, idx) => {
                  const selected = repeatDays.includes(idx);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleRepeatDay(idx)}
                      className={
                        selected
                          ? "rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          : "rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-400 cursor-pointer"
                      }
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <TargetAudiencePicker
            targetMode={targetMode}
            onTargetModeChange={setTargetMode}
            batchId={batchId}
            onBatchIdChange={setBatchId}
            selectedStudentIds={selectedStudentIds}
            onSelectedStudentIdsChange={setSelectedStudentIds}
            batches={data.batches}
            students={data.students}
          />

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setModalOpen(false)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {assignType === "routine"
                  ? "Push Daily Routine"
                  : "Push Homework"}
              </span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Homework / Routine Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deletingId) setDeleteTarget(null);
        }}
        title="Delete Assignment Broadcast"
        description="This permanently removes the assignment from all targeted students' StudyOS task lists."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3.5 text-xs text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <p className="leading-relaxed">
              Delete{" "}
              <span className="font-bold text-white">
                {deleteTarget?.title}
              </span>{" "}
              ? Synced tasks and submission progress for{" "}
              {deleteTarget?.totalCount ?? 0} student(s) will be removed.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-3">
            <button
              type="button"
              disabled={Boolean(deletingId)}
              onClick={() => setDeleteTarget(null)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(deletingId)}
              onClick={handleConfirmDelete}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/20 px-4 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-60 cursor-pointer"
            >
              {deletingId && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Delete Broadcast</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
