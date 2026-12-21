"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  BookOpenCheck,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  GraduationCap,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import type { BroadcastTargetMode } from "@/lib/institute/sync-helpers";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";
import { TargetAudiencePicker } from "@/components/institute/target-audience-picker";
import {
  createTestBroadcastAction,
  deleteInstituteBroadcastAction,
  nudgeLowReadinessStudentsAction,
} from "@/lib/actions/institute-broadcasts";
import type {
  InstituteExamsData,
  InstituteTestBroadcastItem,
} from "@/lib/queries/institute-broadcasts";

function formatCountdownBadge(daysLeft: number | null): {
  label: string;
  pillClass: string;
} {
  if (daysLeft === null) {
    return {
      label: "Scheduled",
      pillClass: "border-white/15 bg-white/[0.06] text-slate-200",
    };
  }
  if (daysLeft < 0) {
    return {
      label: `${Math.abs(daysLeft)}d ago`,
      pillClass: "border-white/10 bg-white/[0.04] text-slate-400",
    };
  }
  if (daysLeft === 0) {
    return {
      label: "Exam Today",
      pillClass: "border-rose-400/45 bg-rose-500/20 text-rose-200",
    };
  }
  if (daysLeft === 1) {
    return {
      label: "Tomorrow",
      pillClass: "border-amber-400/45 bg-amber-500/20 text-amber-200",
    };
  }
  if (daysLeft <= 7) {
    return {
      label: `In ${daysLeft} days`,
      pillClass: "border-cyan-400/40 bg-cyan-500/15 text-cyan-200",
    };
  }
  return {
    label: `In ${daysLeft} days`,
    pillClass: "border-violet-400/35 bg-violet-500/15 text-violet-200",
  };
}

function getReadinessBarClass(percent: number): string {
  if (percent >= 75) {
    return "bg-gradient-to-r from-emerald-400 to-cyan-400 shadow-[0_0_12px_rgba(52,211,153,0.45)]";
  }
  if (percent >= 50) {
    return "bg-gradient-to-r from-violet-500 via-purple-400 to-cyan-400 shadow-[0_0_12px_rgba(139,92,246,0.45)]";
  }
  return "bg-gradient-to-r from-rose-500 to-amber-400 shadow-[0_0_12px_rgba(244,63,94,0.45)]";
}

export function InstituteExamsManager({ data }: { data: InstituteExamsData }) {
  const router = useRouter();
  const { showToast } = useToast();

  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>(
    {},
  );
  const [nudgingId, setNudgingId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<InstituteTestBroadcastItem | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Schedule Test Modal state
  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [subjectName, setSubjectName] = React.useState(
    data.institute.subjects[0] ?? "",
  );
  const [examDate, setExamDate] = React.useState("");
  const [startTime, setStartTime] = React.useState("");
  const [room, setRoom] = React.useState("");
  const [chapters, setChapters] = React.useState<string[]>([]);
  const [chapterInput, setChapterInput] = React.useState("");
  const [targetMode, setTargetMode] =
    React.useState<BroadcastTargetMode>("all");
  const [batchId, setBatchId] = React.useState(data.batches[0]?.id ?? "");
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<string[]>(
    [],
  );
  const [isSaving, setIsSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const openScheduleModal = () => {
    setTitle("");
    setSubjectName(data.institute.subjects[0] ?? "");
    setExamDate("");
    setStartTime("");
    setRoom("");
    setChapters([]);
    setChapterInput("");
    setTargetMode("all");
    setBatchId(data.batches[0]?.id ?? "");
    setSelectedStudentIds([]);
    setFormError(null);
    setModalOpen(true);
  };

  const addChaptersFromInput = () => {
    const raw = chapterInput.trim();
    if (!raw) return;

    const splitItems = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (splitItems.length === 0) return;

    setChapters((prev) => {
      const existingLower = new Set(prev.map((c) => c.toLowerCase()));
      const additions: string[] = [];
      for (const item of splitItems) {
        const truncated = item.slice(0, 120);
        if (!existingLower.has(truncated.toLowerCase())) {
          existingLower.add(truncated.toLowerCase());
          additions.push(truncated);
        }
      }
      return [...prev, ...additions];
    });
    setChapterInput("");
  };

  const removeChapter = (index: number) => {
    setChapters((prev) => prev.filter((_, i) => i !== index));
  };

  const handleScheduleTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    // Include any unsaved text typed inside chapterInput
    let finalChapters = [...chapters];
    const pendingLine = chapterInput.trim();
    if (pendingLine.length > 0) {
      const extraLines = pendingLine
        .split(/\r?\n/)
        .map((l) => l.trim().slice(0, 120))
        .filter((l) => l.length > 0);
      const existingLower = new Set(finalChapters.map((c) => c.toLowerCase()));
      for (const line of extraLines) {
        if (!existingLower.has(line.toLowerCase())) {
          existingLower.add(line.toLowerCase());
          finalChapters.push(line);
        }
      }
      finalChapters = finalChapters.filter(Boolean);
    }

    if (finalChapters.length === 0) {
      setFormError("Please add at least one syllabus chapter.");
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      const res = await createTestBroadcastAction({
        title,
        subjectName,
        examDate,
        startTime: startTime || null,
        room,
        chapters: finalChapters,
        targetMode,
        batchId: targetMode === "batch" ? batchId : null,
        selectedStudentIds:
          targetMode === "selected" ? selectedStudentIds : undefined,
      });

      if (!res.success) {
        setFormError(res.error ?? "Unable to schedule coaching test.");
      } else {
        setModalOpen(false);
        showToast(res.message ?? "Coaching test published!", "success");
        router.refresh();
      }
    } catch {
      setFormError("Network error while publishing coaching test.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleNudge = async (test: InstituteTestBroadcastItem) => {
    if (nudgingId || test.lowReadinessCount === 0) return;
    setNudgingId(test.id);
    try {
      const res = await nudgeLowReadinessStudentsAction(test.id);
      if (res.success) {
        showToast(res.message ?? "Revision nudge pushed!", "success");
      } else {
        showToast(res.error ?? "Failed to send nudge.", "error");
      }
    } catch {
      showToast("Network error while sending nudge.", "error");
    } finally {
      setNudgingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deletingId) return;
    setDeletingId(deleteTarget.id);
    try {
      const res = await deleteInstituteBroadcastAction(deleteTarget.id);
      if (res.success) {
        showToast(res.message ?? "Coaching test removed.", "success");
        setDeleteTarget(null);
        router.refresh();
      } else {
        showToast(res.error ?? "Failed to remove test.", "error");
      }
    } catch {
      showToast("Network error while removing test.", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Coaching Test Series &amp; Live Syllabus Readiness
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Schedule tests with chapter checklists and watch live syllabus
            completion &amp; weakest chapter bottlenecks across your batch.
          </p>
        </div>

        <button
          type="button"
          onClick={openScheduleModal}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.5)] hover:scale-[1.02] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Schedule Coaching Test</span>
        </button>
      </div>

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Scheduled Tests
            </span>
            <GraduationCap className="h-4 w-4 text-violet-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {data.kpis.totalTests}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Synced to student Exams &amp; Alerts
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Batch Average Readiness
            </span>
            <TrendingUp className="h-4 w-4 text-cyan-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {data.kpis.averageReadiness}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Live student chapter checklist average
          </p>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Needs Revision (&lt;50%)
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-300" />
          </div>
          <p className="mt-3 font-mono text-2xl font-bold text-white">
            {data.kpis.studentsBelow50}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Student test entries below 50% ready
          </p>
        </div>
      </div>

      {/* Test Intelligence Cards */}
      {data.tests.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-violet-300" />
          <h2 className="mt-3 text-base font-bold text-white">
            No Coaching Tests Scheduled Yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
            Publish a coaching test with chapter syllabus checklists so
            students can track preparation and you can spot weak chapters before
            exam day.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {data.tests.map((test) => {
            const countdown = formatCountdownBadge(test.daysLeft);
            const isExpanded = Boolean(expandedIds[test.id]);
            const audienceLabel =
              test.targetMode === "batch"
                ? test.batchName || "Specific Batch"
                : test.targetMode === "selected"
                  ? `Selected (${test.totalTargeted})`
                  : "All Students";

            return (
              <section
                key={test.id}
                className="glass-card rounded-3xl p-5 sm:p-6"
              >
                {/* Header & Action Row */}
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                        {test.subjectName}
                      </span>

                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold",
                          countdown.pillClass,
                        )}
                      >
                        {countdown.label}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-slate-300">
                        <Users className="h-3 w-3 text-cyan-300" />
                        {audienceLabel}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-slate-300">
                        <BookOpenCheck className="h-3 w-3 text-violet-300" />
                        {test.chapters.length} Chapters
                      </span>
                    </div>

                    <h2 className="mt-2.5 text-lg font-bold text-white">
                      {test.title}
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      {test.examDate && (
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-cyan-300" />
                          <span className="font-mono text-slate-200">
                            {test.examDate}
                          </span>
                        </span>
                      )}
                      {test.startTime && (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-violet-300" />
                          <span className="font-mono text-slate-200">
                            {test.startTime}
                          </span>
                        </span>
                      )}
                      {test.room && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-amber-300" />
                          <span>{test.room}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={
                        test.lowReadinessCount === 0 || nudgingId === test.id
                      }
                      onClick={() => handleNudge(test)}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-all cursor-pointer",
                        test.lowReadinessCount === 0
                          ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300 opacity-75 cursor-not-allowed"
                          : "border-amber-400/45 bg-amber-500/15 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.2)] hover:bg-amber-500/25",
                      )}
                    >
                      {nudgingId === test.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <BellRing className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {test.lowReadinessCount === 0
                          ? "All 50%+ Ready"
                          : `Nudge Low Readiness (<50%) • ${test.lowReadinessCount}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExpand(test.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 text-xs font-semibold text-slate-200 hover:border-violet-400/40 hover:text-white cursor-pointer"
                    >
                      <span>Students ({test.totalTargeted})</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === test.id}
                      onClick={() => setDeleteTarget(test)}
                      aria-label={`Delete ${test.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 hover:border-rose-400/40 hover:text-rose-300 cursor-pointer"
                    >
                      {deletingId === test.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Batch Average Readiness Bar */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      Batch Average Syllabus Readiness
                    </span>
                    <span className="font-mono font-bold text-cyan-300">
                      {test.averageReadiness}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        getReadinessBarClass(test.averageReadiness),
                      )}
                      style={{ width: `${test.averageReadiness}%` }}
                    />
                  </div>
                </div>

                {/* Weakest Chapters Radar */}
                {test.weakestChapters.length > 0 && (
                  <div className="mt-5 glass-subcard rounded-2xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-300" />
                        <h3 className="text-xs font-bold text-white">
                          Weakest Chapters Radar (Sorted by Completion)
                        </h3>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Highlights chapters below 50% batch completion
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {test.weakestChapters.map((ch) => {
                        const isBottleneck = ch.completionPercent < 50;
                        return (
                          <div
                            key={ch.id}
                            className={cn(
                              "rounded-xl border p-3",
                              isBottleneck
                                ? "border-rose-400/30 bg-rose-500/[0.07]"
                                : "border-white/[0.07] bg-white/[0.03]",
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-semibold text-white">
                                {ch.title}
                              </span>
                              <span
                                className={cn(
                                  "shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold",
                                  isBottleneck
                                    ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                                    : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
                                )}
                              >
                                {ch.completionPercent}%
                              </span>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-3">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all",
                                    isBottleneck
                                      ? "bg-gradient-to-r from-rose-500 to-amber-400"
                                      : "bg-gradient-to-r from-emerald-400 to-cyan-400",
                                  )}
                                  style={{ width: `${ch.completionPercent}%` }}
                                />
                              </div>
                              <span className="shrink-0 font-mono text-[10px] text-slate-400">
                                {ch.completedStudents}/{ch.totalStudents} done
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Expandable Per-Student Readiness Breakdown */}
                {isExpanded && (
                  <div className="mt-4 border-t border-white/[0.08] pt-4">
                    <h3 className="mb-3 text-xs font-bold text-slate-200">
                      Student Syllabus Progress (Lowest Readiness First)
                    </h3>
                    {test.studentReadiness.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">
                        No active students linked to this test.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {test.studentReadiness.map((st) => (
                          <div
                            key={st.studentId}
                            className="glass-subcard rounded-2xl p-3.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-white">
                                  {st.fullName}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {st.rollNo ? `Roll #${st.rollNo}` : "Student"}
                                  {st.className ? ` • ${st.className}` : ""}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <span
                                  className={cn(
                                    "font-mono text-xs font-bold",
                                    st.readinessPercent < 50
                                      ? "text-rose-300"
                                      : st.readinessPercent >= 75
                                        ? "text-emerald-300"
                                        : "text-cyan-300",
                                  )}
                                >
                                  {st.readinessPercent}%
                                </span>
                                <p className="font-mono text-[10px] text-slate-400">
                                  {st.completedChapters}/{st.totalChapters}{" "}
                                  chapters
                                </p>
                              </div>
                            </div>

                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                              <div
                                className={cn(
                                  "h-full rounded-full transition-all",
                                  getReadinessBarClass(st.readinessPercent),
                                )}
                                style={{ width: `${st.readinessPercent}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Schedule Coaching Test Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!isSaving) setModalOpen(false);
        }}
        title="Schedule Coaching Test & Syllabus"
        description="Creates linked Exam cards with interactive chapter checklists for every targeted student."
        className="max-w-xl"
      >
        <form onSubmit={handleScheduleTest} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Test Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. NEET Major Mock Test #03"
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
                list="institute-exam-subjects"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Organic Chemistry"
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
              {data.institute.subjects.length > 0 && (
                <datalist id="institute-exam-subjects">
                  {data.institute.subjects.map((sub) => (
                    <option key={sub} value={sub} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Exam Date *
              </label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Room / Hall
              </label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Hall A"
                maxLength={60}
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Interactive Syllabus Chapters Builder */}
          <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <BookOpenCheck className="h-3.5 w-3.5 text-violet-300" />
                <span>Syllabus Chapters Builder *</span>
              </label>
              <span className="font-mono text-[11px] text-cyan-300">
                {chapters.length} chapter{chapters.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <textarea
                rows={2}
                value={chapterInput}
                onChange={(e) => setChapterInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    addChaptersFromInput();
                  }
                }}
                placeholder="Type chapter name and press Add (or paste multiple lines)..."
                className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={addChaptersFromInput}
                disabled={!chapterInput.trim()}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>

            {chapters.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {chapters.map((ch, idx) => (
                  <span
                    key={`${ch}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-100"
                  >
                    <span className="font-mono text-[10px] text-cyan-300">
                      {idx + 1}.
                    </span>
                    <span className="max-w-[200px] truncate">{ch}</span>
                    <button
                      type="button"
                      onClick={() => removeChapter(idx)}
                      aria-label={`Remove chapter ${ch}`}
                      className="rounded-full p-0.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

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
              disabled={isSaving}
              onClick={() => setModalOpen(false)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Publish Coaching Test</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Coaching Test Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deletingId) setDeleteTarget(null);
        }}
        title="Delete Coaching Test"
        description="This permanently removes the test and its syllabus checklist from all targeted students' Exams."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3.5 text-xs text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <p className="leading-relaxed">
              Delete{" "}
              <span className="font-bold text-white">
                {deleteTarget?.title}
              </span>
              ? Synced exam records and student readiness tracking for{" "}
              {deleteTarget?.totalTargeted ?? 0} student(s) will be removed.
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
              <span>Delete Test</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
