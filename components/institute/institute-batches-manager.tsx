"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarRange,
  Check,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";
import {
  createInstituteBatchAction,
  deleteInstituteBatchAction,
  updateBatchEnrollmentsAction,
  updateInstituteBatchAction,
} from "@/lib/actions/institute";
import type {
  ConnectedStudentRow,
  InstituteBatchItem,
} from "@/lib/queries/institute";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const BATCH_COLORS: ReadonlyArray<{
  value: SubjectColor;
  label: string;
  dotClass: string;
  pillClass: string;
}> = [
  {
    value: "violet",
    label: "Violet",
    dotClass: "bg-violet-400",
    pillClass: "border-violet-400/35 bg-violet-500/15 text-violet-200",
  },
  {
    value: "cyan",
    label: "Cyan",
    dotClass: "bg-cyan-400",
    pillClass: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
  },
  {
    value: "emerald",
    label: "Emerald",
    dotClass: "bg-emerald-400",
    pillClass: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
  },
  {
    value: "amber",
    label: "Amber",
    dotClass: "bg-amber-400",
    pillClass: "border-amber-400/35 bg-amber-500/15 text-amber-200",
  },
  {
    value: "rose",
    label: "Rose",
    dotClass: "bg-rose-400",
    pillClass: "border-rose-400/35 bg-rose-500/15 text-rose-200",
  },
  {
    value: "blue",
    label: "Blue",
    dotClass: "bg-blue-400",
    pillClass: "border-blue-400/35 bg-blue-500/15 text-blue-200",
  },
];

const COLOR_BADGE_MAP: Record<SubjectColor, string> = {
  violet: "border-violet-400/35 bg-violet-500/15 text-violet-200",
  cyan: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
  emerald: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
  amber: "border-amber-400/35 bg-amber-500/15 text-amber-200",
  rose: "border-rose-400/35 bg-rose-500/15 text-rose-200",
  blue: "border-blue-400/35 bg-blue-500/15 text-blue-200",
};

export function InstituteBatchesManager({
  batches,
  students,
}: {
  batches: InstituteBatchItem[];
  students: ConnectedStudentRow[];
}) {
  const router = useRouter();
  const { showToast } = useToast();

  // Create / Edit Modal state
  const [formModalOpen, setFormModalOpen] = React.useState(false);
  const [editingBatch, setEditingBatch] =
    React.useState<InstituteBatchItem | null>(null);
  const [name, setName] = React.useState("");
  const [subjectName, setSubjectName] = React.useState("");
  const [color, setColor] = React.useState<SubjectColor>("violet");
  const [repeatDays, setRepeatDays] = React.useState<number[]>([
    0, 1, 2, 3, 4, 5,
  ]);
  const [startTime, setStartTime] = React.useState("16:00");
  const [endTime, setEndTime] = React.useState("17:15");
  const [room, setRoom] = React.useState("");
  const [isSavingBatch, setIsSavingBatch] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Delete state
  const [deleteTarget, setDeleteTarget] =
    React.useState<InstituteBatchItem | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Manage Students Enrollment Modal state
  const [enrollModalBatch, setEnrollModalBatch] =
    React.useState<InstituteBatchItem | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<string[]>(
    [],
  );
  const [studentSearch, setStudentSearch] = React.useState("");
  const [isSavingEnrollments, setIsSavingEnrollments] = React.useState(false);

  const openCreateModal = () => {
    setEditingBatch(null);
    setName("");
    setSubjectName("");
    setColor("violet");
    setRepeatDays([0, 1, 2, 3, 4, 5]);
    setStartTime("16:00");
    setEndTime("17:15");
    setRoom("");
    setFormError(null);
    setFormModalOpen(true);
  };

  const openEditModal = (batch: InstituteBatchItem) => {
    setEditingBatch(batch);
    setName(batch.name);
    setSubjectName(batch.subjectName);
    setColor(batch.color);
    setRepeatDays(
      batch.repeatDays.length > 0 ? [...batch.repeatDays] : [0, 1, 2, 3, 4, 5],
    );
    setStartTime(batch.startTime);
    setEndTime(batch.endTime);
    setRoom(batch.room ?? "");
    setFormError(null);
    setFormModalOpen(true);
  };

  const openManageStudentsModal = (batch: InstituteBatchItem) => {
    setEnrollModalBatch(batch);
    setSelectedStudentIds([...batch.enrolledStudentIds]);
    setStudentSearch("");
  };

  const toggleDay = (idx: number) => {
    setRepeatDays((prev) =>
      prev.includes(idx)
        ? prev.filter((d) => d !== idx)
        : [...prev, idx].sort((a, b) => a - b),
    );
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingBatch) return;

    setFormError(null);
    setIsSavingBatch(true);
    try {
      const res = editingBatch
        ? await updateInstituteBatchAction({
            batchId: editingBatch.id,
            name,
            subjectName,
            color,
            repeatDays,
            startTime,
            endTime,
            room,
          })
        : await createInstituteBatchAction({
            name,
            subjectName,
            color,
            repeatDays,
            startTime,
            endTime,
            room,
          });

      if (!res.success) {
        setFormError(res.error ?? "Failed to save batch.");
      } else {
        setFormModalOpen(false);
        showToast(
          res.message ??
            (editingBatch ? "Batch updated!" : "Coaching batch created!"),
          "success",
        );
        router.refresh();
      }
    } catch {
      setFormError("Network error while saving batch.");
    } finally {
      setIsSavingBatch(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deletingId) return;
    setDeletingId(deleteTarget.id);
    try {
      const res = await deleteInstituteBatchAction(deleteTarget.id);
      if (res.success) {
        showToast(res.message ?? "Batch deleted.", "success");
        setDeleteTarget(null);
        router.refresh();
      } else {
        showToast(res.error ?? "Failed to delete batch.", "error");
      }
    } catch {
      showToast("Network error while deleting batch.", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredStudents = React.useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (st) =>
        st.fullName.toLowerCase().includes(q) ||
        (st.rollNo && st.rollNo.toLowerCase().includes(q)) ||
        (st.className && st.className.toLowerCase().includes(q)),
    );
  }, [students, studentSearch]);

  const selectedSet = React.useMemo(
    () => new Set(selectedStudentIds),
    [selectedStudentIds],
  );

  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  };

  const handleSelectAllFiltered = () => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      for (const st of filteredStudents) {
        next.add(st.studentId);
      }
      return Array.from(next);
    });
  };

  const handleClearSelection = () => {
    if (studentSearch.trim()) {
      const filteredSet = new Set(filteredStudents.map((s) => s.studentId));
      setSelectedStudentIds((prev) => prev.filter((id) => !filteredSet.has(id)));
      return;
    }
    setSelectedStudentIds([]);
  };

  const handleSaveEnrollments = async () => {
    if (!enrollModalBatch || isSavingEnrollments) return;
    setIsSavingEnrollments(true);
    try {
      const res = await updateBatchEnrollmentsAction({
        batchId: enrollModalBatch.id,
        studentIds: selectedStudentIds,
      });

      if (!res.success) {
        showToast(res.error ?? "Unable to save enrollments.", "error");
      } else {
        showToast(res.message ?? "Batch enrollments updated!", "success");
        setEnrollModalBatch(null);
        router.refresh();
      }
    } catch {
      showToast("Network error while updating batch enrollments.", "error");
    } finally {
      setIsSavingEnrollments(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Coaching Batches &amp; Timetable Sync
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Every batch schedule automatically syncs to enrolled students&apos;
            StudyOS Timetable and triggers 30-min lock-screen class alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.5)] hover:scale-[1.02] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Coaching Batch</span>
        </button>
      </div>

      {batches.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center">
          <CalendarRange className="mx-auto h-10 w-10 text-violet-300" />
          <h2 className="mt-3 text-base font-bold text-white">
            No Coaching Batches Yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
            Create batches like &ldquo;Class 12 Physics Evening (Mon–Sat)&rdquo;
            and enroll students to auto-populate their weekly timetable.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {batches.map((batch) => (
            <div
              key={batch.id}
              className="glass-card flex flex-col justify-between rounded-3xl p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                        COLOR_BADGE_MAP[batch.color] ?? COLOR_BADGE_MAP.violet,
                      )}
                    >
                      {batch.subjectName}
                    </span>
                    <h3 className="mt-2 truncate text-base font-bold text-white">
                      {batch.name}
                    </h3>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(batch)}
                      aria-label={`Edit ${batch.name}`}
                      title="Edit batch"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition-colors hover:border-violet-400/45 hover:bg-violet-500/15 hover:text-white cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === batch.id}
                      onClick={() => setDeleteTarget(batch)}
                      aria-label={`Delete ${batch.name}`}
                      title="Delete batch"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 transition-colors hover:border-rose-400/40 hover:text-rose-300 cursor-pointer"
                    >
                      {deletingId === batch.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-300">
                  <p className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-cyan-300" />
                    <span>
                      {batch.startTime} – {batch.endTime}
                    </span>
                  </p>
                  {batch.room && (
                    <p className="flex items-center gap-2 text-slate-400">
                      <MapPin className="h-3.5 w-3.5 text-violet-300" />
                      <span>{batch.room}</span>
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-1">
                  {DAY_LABELS.map((label, idx) => {
                    const active = batch.repeatDays.includes(idx);
                    return (
                      <span
                        key={label}
                        className={
                          active
                            ? "rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200"
                            : "rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 text-[10px] text-slate-500"
                        }
                      >
                        {label}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                  <Users className="h-3.5 w-3.5 text-violet-300" />
                  {batch.enrolledCount} Enrolled
                </span>

                <button
                  type="button"
                  onClick={() => openManageStudentsModal(batch)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/12 px-3 text-[11px] font-semibold text-cyan-200 transition-colors hover:border-cyan-300/55 hover:bg-cyan-500/22 cursor-pointer"
                >
                  <Users className="h-3 w-3" />
                  <span>Manage Students</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Batch Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => {
          if (!isSavingBatch) setFormModalOpen(false);
        }}
        title={editingBatch ? "Edit Coaching Batch" : "Create Coaching Batch"}
        description={
          editingBatch
            ? "Changes automatically re-sync across enrolled students' StudyOS timetables."
            : "Enrolled students will automatically receive this batch in their StudyOS Timetable."
        }
      >
        <form onSubmit={handleSaveBatch} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Batch Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Class 12 Evening Batch"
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
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Physics"
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Badge Color
            </label>
            <div className="flex flex-wrap gap-1.5">
              {BATCH_COLORS.map((c) => {
                const active = color === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                      active
                        ? c.pillClass
                        : "border-white/10 bg-white/[0.04] text-slate-400 hover:text-white",
                    )}
                  >
                    <span className={cn("h-2 w-2 rounded-full", c.dotClass)} />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Repeat Days
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DAY_LABELS.map((day, idx) => {
                const selected = repeatDays.includes(idx);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(idx)}
                    className={
                      selected
                        ? "rounded-xl border border-violet-400/50 bg-violet-500/25 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        : "rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-400 cursor-pointer"
                    }
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Start Time
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                End Time
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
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
                placeholder="Room 2"
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isSavingBatch}
              onClick={() => setFormModalOpen(false)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingBatch}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white cursor-pointer"
            >
              {isSavingBatch && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{editingBatch ? "Update Batch" : "Save Batch"}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Manage Students Enrollment Modal */}
      <Modal
        open={Boolean(enrollModalBatch)}
        onClose={() => {
          if (!isSavingEnrollments) setEnrollModalBatch(null);
        }}
        title={
          enrollModalBatch
            ? `Manage Students • ${enrollModalBatch.name}`
            : "Manage Students"
        }
        description="Checked students receive auto-synced timetable classes and schedule notifications."
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search name, roll no, or class..."
                className="h-9 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                disabled={filteredStudents.length === 0}
                className="h-8 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-2.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50 cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={handleClearSelection}
                disabled={selectedStudentIds.length === 0}
                className="h-8 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-[11px] font-medium text-slate-300 hover:text-white disabled:opacity-50 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              Active students: {students.length}
            </span>
            <span className="font-mono font-semibold text-violet-200">
              {selectedStudentIds.length} selected
            </span>
          </div>

          {students.length === 0 ? (
            <div className="glass-subcard rounded-2xl p-6 text-center text-xs text-slate-400">
              No active students connected to your institute yet. Connect
              students via Sync Key or share your Invite Link first.
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="glass-subcard rounded-2xl p-6 text-center text-xs text-slate-400">
              No active students match &ldquo;{studentSearch}&rdquo;.
            </div>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {filteredStudents.map((st) => {
                const isSelected = selectedSet.has(st.studentId);
                return (
                  <button
                    key={st.studentId}
                    type="button"
                    onClick={() => toggleStudentSelection(st.studentId)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer",
                      isSelected
                        ? "border-violet-400/50 bg-violet-500/15"
                        : "border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-xs font-bold text-white">
                          {st.fullName}
                        </span>
                        {st.rollNo && (
                          <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-slate-200">
                            Roll #{st.rollNo}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {st.className || "Student"}
                        {st.schoolName ? ` • ${st.schoolName}` : ""}
                      </p>
                    </div>

                    <div
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                        isSelected
                          ? "border-violet-400 bg-violet-500 text-white"
                          : "border-white/20 bg-white/[0.04]",
                      )}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isSavingEnrollments}
              onClick={() => setEnrollModalBatch(null)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSavingEnrollments}
              onClick={handleSaveEnrollments}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {isSavingEnrollments && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <span>Save Enrollments</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Batch Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deletingId) setDeleteTarget(null);
        }}
        title="Delete Coaching Batch"
        description="This removes the batch schedule from all enrolled students' StudyOS timetables."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3.5 text-xs text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <p className="leading-relaxed">
              Delete{" "}
              <span className="font-bold text-white">
                {deleteTarget?.name}
              </span>{" "}
              ({deleteTarget?.enrolledCount ?? 0} enrolled students)? Synced
              weekly timetable classes for this batch will be removed.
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
              <span>Delete Batch</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
