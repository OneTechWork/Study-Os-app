"use client";

import * as React from "react";
import { Check, Search, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BroadcastTargetMode } from "@/lib/institute/sync-helpers";
import type {
  BroadcastOptionBatch,
  BroadcastOptionStudent,
} from "@/lib/queries/institute-broadcasts";

export interface TargetAudiencePickerProps {
  targetMode: BroadcastTargetMode;
  onTargetModeChange: (mode: BroadcastTargetMode) => void;
  batchId: string;
  onBatchIdChange: (id: string) => void;
  selectedStudentIds: string[];
  onSelectedStudentIdsChange: React.Dispatch<React.SetStateAction<string[]>>;
  batches: BroadcastOptionBatch[];
  students: BroadcastOptionStudent[];
}

export function TargetAudiencePicker({
  targetMode,
  onTargetModeChange,
  batchId,
  onBatchIdChange,
  selectedStudentIds,
  onSelectedStudentIdsChange,
  batches,
  students,
}: TargetAudiencePickerProps) {
  const [search, setSearch] = React.useState("");

  const filteredStudents = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        (s.rollNo && s.rollNo.toLowerCase().includes(q)) ||
        (s.className && s.className.toLowerCase().includes(q)),
    );
  }, [students, search]);

  const selectedSet = React.useMemo(
    () => new Set(selectedStudentIds),
    [selectedStudentIds],
  );

  const selectedBatch = batches.find((b) => b.id === batchId);
  const resolvedCount =
    targetMode === "all"
      ? students.length
      : targetMode === "batch"
        ? (selectedBatch?.enrolledStudentIds.length ?? 0)
        : selectedStudentIds.length;

  const toggleStudent = (studentId: string) => {
    onSelectedStudentIdsChange((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId],
    );
  };

  const selectFiltered = () => {
    onSelectedStudentIdsChange((prev) => {
      const next = new Set(prev);
      for (const s of filteredStudents) next.add(s.studentId);
      return Array.from(next);
    });
  };

  const clearSelection = () => {
    if (search.trim()) {
      const visible = new Set(filteredStudents.map((s) => s.studentId));
      onSelectedStudentIdsChange((prev) =>
        prev.filter((id) => !visible.has(id)),
      );
      return;
    }
    onSelectedStudentIdsChange([]);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <Users className="h-3.5 w-3.5 text-cyan-300" />
          <span>Target Audience</span>
        </label>
        <span className="font-mono text-[11px] font-semibold text-violet-200">
          {resolvedCount} {resolvedCount === 1 ? "student" : "students"}
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.08] bg-[#090e1c] p-1">
        {(
          [
            { id: "all", label: "All Students" },
            { id: "batch", label: "Specific Batch" },
            { id: "selected", label: "Selected" },
          ] as const
        ).map((tab) => {
          const active = targetMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTargetModeChange(tab.id)}
              className={cn(
                "rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer",
                active
                  ? "bg-gradient-to-r from-violet-600/80 to-indigo-600/80 text-white shadow-[0_0_14px_rgba(139,92,246,0.4)]"
                  : "text-slate-400 hover:text-white",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {targetMode === "batch" && (
        <div>
          {batches.length === 0 ? (
            <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
              No batches available yet. Create a coaching batch first or choose
              All Students.
            </p>
          ) : (
            <select
              value={batchId}
              onChange={(e) => onBatchIdChange(e.target.value)}
              className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#0e1529] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
            >
              <option value="">Choose a coaching batch...</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.subjectName}) • {b.enrolledStudentIds.length}{" "}
                  enrolled
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {targetMode === "selected" && (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or roll no..."
                className="h-8 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-8 pr-3 text-[11px] text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={selectFiltered}
                disabled={filteredStudents.length === 0}
                className="h-8 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-2.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50 cursor-pointer"
              >
                All
              </button>
              <button
                type="button"
                onClick={clearSelection}
                disabled={selectedStudentIds.length === 0}
                className="h-8 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-[11px] text-slate-300 hover:text-white disabled:opacity-50 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          {students.length === 0 ? (
            <p className="py-3 text-center text-[11px] text-slate-400">
              No active students connected yet.
            </p>
          ) : filteredStudents.length === 0 ? (
            <p className="py-3 text-center text-[11px] text-slate-400">
              No students match your search.
            </p>
          ) : (
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {filteredStudents.map((st) => {
                const checked = selectedSet.has(st.studentId);
                return (
                  <button
                    key={st.studentId}
                    type="button"
                    onClick={() => toggleStudent(st.studentId)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer",
                      checked
                        ? "border-violet-400/50 bg-violet-500/15"
                        : "border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06]",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-white">
                        {st.fullName}
                        {st.rollNo ? ` • #${st.rollNo}` : ""}
                      </p>
                      {st.className && (
                        <p className="truncate text-[10px] text-slate-400">
                          {st.className}
                        </p>
                      )}
                    </div>
                    <div
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                        checked
                          ? "border-violet-400 bg-violet-500 text-white"
                          : "border-white/20 bg-white/[0.04]",
                      )}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
