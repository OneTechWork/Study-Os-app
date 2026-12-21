"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  CalendarRange,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  KeyRound,
  Loader2,
  MoreHorizontal,
  Pencil,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";
import { getDateKeyInTimeZone, getDayAndMonthLabels } from "@/lib/date-utils";
import {
  connectStudentToInstituteAction,
  lookupStudentBySyncKeyAction,
  removeStudentFromInstituteAction,
  type VerifiedStudentPreview,
} from "@/lib/actions/institute";
import {
  sendPersonalStudentPushAction,
  updateStudentBatchesAndRollAction,
} from "@/lib/actions/institute-student-actions";
import type {
  ConnectedStudentRow,
  InstituteBatchItem,
} from "@/lib/queries/institute";
import type { SubjectColor } from "@/types";

const AVATAR_STYLES: Record<SubjectColor, string> = {
  violet:
    "border-violet-400/50 bg-gradient-to-br from-violet-500/35 to-purple-600/25 text-violet-100 shadow-[0_0_18px_rgba(139,92,246,0.35)]",
  cyan: "border-cyan-400/50 bg-gradient-to-br from-cyan-500/35 to-sky-600/25 text-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.3)]",
  emerald:
    "border-emerald-400/50 bg-gradient-to-br from-emerald-500/35 to-teal-600/25 text-emerald-100 shadow-[0_0_18px_rgba(52,211,153,0.3)]",
  amber:
    "border-amber-400/50 bg-gradient-to-br from-amber-500/35 to-orange-600/25 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.3)]",
  rose: "border-rose-400/50 bg-gradient-to-br from-rose-500/35 to-pink-600/25 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.3)]",
  blue: "border-blue-400/50 bg-gradient-to-br from-blue-500/35 to-indigo-600/25 text-blue-100 shadow-[0_0_18px_rgba(59,130,246,0.3)]",
};

const NUDGE_PRESETS = [
  {
    chip: "⏰ Complete pending tasks",
    title: "Homework Check-In",
    message:
      "Quick reminder to complete your pending coaching assignments in StudyOS Tasks.",
  },
  {
    chip: "🔥 Log 30m Focus today",
    title: "Daily Focus Reminder",
    message:
      "Spend at least 30 focused minutes in StudyOS Focus today to maintain your study streak!",
  },
  {
    chip: "🌟 Great effort this week!",
    title: "Keep up the momentum!",
    message:
      "Awesome consistency with your self-study hours this week. Keep pushing forward!",
  },
];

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

function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? "");
  const safeFormula = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safeFormula.replace(/"/g, '""')}"`;
}

function formatLastActiveLabel(
  lastStudyDate: string | null,
  todayIstKey: string,
  timeZone = "Asia/Kolkata",
): string {
  if (!lastStudyDate) return "No sessions yet";
  const dt = new Date(lastStudyDate);
  if (Number.isNaN(dt.getTime())) return "No sessions yet";
  const key = getDateKeyInTimeZone(dt, timeZone);
  if (key === todayIstKey) return "Active today";
  return `Last studied ${getDayAndMonthLabels(key).fullDateLabel}`;
}

export function InstituteStudentsManager({
  students,
  batches,
  institute,
  todayIstKey,
  timeZone = "Asia/Kolkata",
}: {
  students: ConnectedStudentRow[];
  batches: InstituteBatchItem[];
  institute: {
    id: string;
    name: string;
    joinCode: string;
  };
  todayIstKey: string;
  timeZone?: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();

  // Header Invite Link Copy state
  const [copiedHeaderInvite, setCopiedHeaderInvite] = React.useState(false);
  const [copiedModalInvite, setCopiedModalInvite] = React.useState(false);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Directory Filter state
  const [batchFilter, setBatchFilter] = React.useState<string>("all");
  const [attentionOnly, setAttentionOnly] = React.useState(false);
  const [searchFilter, setSearchFilter] = React.useState("");
  const deferredSearchFilter = React.useDeferredValue(searchFilter);

  // Dedicated Connect Student Modal state
  const [connectModalOpen, setConnectModalOpen] = React.useState(false);
  const [syncKeyInput, setSyncKeyInput] = React.useState("");
  const [isLookingUp, setIsLookingUp] = React.useState(false);
  const [lookupError, setLookupError] = React.useState<string | null>(null);
  const [verifiedStudent, setVerifiedStudent] =
    React.useState<VerifiedStudentPreview | null>(null);
  const [selectedBatchId, setSelectedBatchId] = React.useState<string>(
    batches[0]?.id ?? "",
  );
  const [rollNo, setRollNo] = React.useState("");
  const [isConnecting, setIsConnecting] = React.useState(false);

  // Row Overflow Menu state
  const [openMenuStudentId, setOpenMenuStudentId] = React.useState<
    string | null
  >(null);

  // Edit Batch & Roll Modal state
  const [editTarget, setEditTarget] =
    React.useState<ConnectedStudentRow | null>(null);
  const [editRollDraft, setEditRollDraft] = React.useState("");
  const [editBatchIds, setEditBatchIds] = React.useState<string[]>([]);
  const [isSavingEdit, setIsSavingEdit] = React.useState(false);

  // Send Nudge Modal state
  const [nudgeTarget, setNudgeTarget] =
    React.useState<ConnectedStudentRow | null>(null);
  const [nudgeTitle, setNudgeTitle] = React.useState("");
  const [nudgeMessage, setNudgeMessage] = React.useState("");
  const [isSendingNudge, setIsSendingNudge] = React.useState(false);
  const [nudgeError, setNudgeError] = React.useState<string | null>(null);

  // Disconnect Confirmation Modal state
  const [disconnectTarget, setDisconnectTarget] =
    React.useState<ConnectedStudentRow | null>(null);
  const [isDisconnecting, setIsDisconnecting] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    if (!openMenuStudentId) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && target.closest(`[data-student-menu="${openMenuStudentId}"]`)) {
        return;
      }
      setOpenMenuStudentId(null);
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuStudentId(null);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [openMenuStudentId]);

  const kpis = React.useMemo(() => {
    const total = students.length;
    let activeToday = 0;
    let totalFocus7d = 0;
    let needsAttention = 0;

    for (const st of students) {
      if (st.lastStudyDate) {
        const dt = new Date(st.lastStudyDate);
        if (
          !Number.isNaN(dt.getTime()) &&
          getDateKeyInTimeZone(dt, timeZone) === todayIstKey
        ) {
          activeToday += 1;
        }
      }
      totalFocus7d += st.focusMinutes7d;
      if (st.focusMinutes7d < 60 || st.pendingBroadcastTasks > 0) {
        needsAttention += 1;
      }
    }

    const activeTodayPct =
      total > 0 ? Math.round((activeToday / total) * 100) : 0;
    const avgHours7d =
      total > 0 ? (totalFocus7d / 60 / total).toFixed(1) : "0.0";

    return {
      total,
      activeToday,
      activeTodayPct,
      avgHours7d,
      needsAttention,
    };
  }, [students, todayIstKey, timeZone]);

  const filteredStudents = React.useMemo(() => {
    const q = deferredSearchFilter.trim().toLowerCase();
    return students.filter((st) => {
      if (
        batchFilter !== "all" &&
        !st.batches.some((b) => b.id === batchFilter)
      ) {
        return false;
      }
      if (
        attentionOnly &&
        !(st.focusMinutes7d < 60 || st.pendingBroadcastTasks > 0)
      ) {
        return false;
      }
      if (q) {
        const nameMatch = st.fullName.toLowerCase().includes(q);
        const classMatch = (st.className ?? "").toLowerCase().includes(q);
        const rollMatch = (st.rollNo ?? "").toLowerCase().includes(q);
        if (!nameMatch && !classMatch && !rollMatch) return false;
      }
      return true;
    });
  }, [students, batchFilter, attentionOnly, deferredSearchFilter]);

  const handleCopyInviteLink = async (source: "header" | "modal") => {
    try {
      const inviteUrl = `${window.location.origin}/join/${institute.joinCode}`;
      await navigator.clipboard.writeText(inviteUrl);
      if (source === "header") setCopiedHeaderInvite(true);
      else setCopiedModalInvite(true);
      showToast(
        "Invite link copied! Share it directly with your students.",
        "success",
      );
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedHeaderInvite(false);
        setCopiedModalInvite(false);
      }, 2500);
    } catch {
      showToast(
        `Copy failed — share code ${institute.joinCode} manually.`,
        "error",
      );
    }
  };

  const handleExportCsv = () => {
    if (filteredStudents.length === 0) return;
    const header = [
      "Name",
      "Roll No",
      "Class",
      "School",
      "Batches",
      "7d Self-Study (hrs)",
      "Tasks Done",
      "Tasks Pending",
      "Last Active",
    ];
    const rows = filteredStudents.map((st) => [
      escapeCsvCell(st.fullName),
      escapeCsvCell(st.rollNo ?? ""),
      escapeCsvCell(st.className ?? ""),
      escapeCsvCell(st.schoolName ?? ""),
      escapeCsvCell(st.batches.map((b) => b.name).join("; ")),
      escapeCsvCell((st.focusMinutes7d / 60).toFixed(1)),
      escapeCsvCell(st.completedBroadcastTasks),
      escapeCsvCell(st.pendingBroadcastTasks),
      escapeCsvCell(formatLastActiveLabel(st.lastStudyDate, todayIstKey, timeZone)),
    ]);

    const csvContent = [header.join(","), ...rows.map((r) => r.join(","))].join(
      "\n",
    );
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${institute.joinCode.toLowerCase()}-students-${todayIstKey}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(
      `Exported ${filteredStudents.length} student record(s) to CSV.`,
      "success",
    );
  };

  const openConnectModal = () => {
    setSyncKeyInput("");
    setLookupError(null);
    setVerifiedStudent(null);
    setSelectedBatchId(batches[0]?.id ?? "");
    setRollNo("");
    setConnectModalOpen(true);
  };

  const handleVerifyKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLookingUp) return;

    setLookupError(null);
    setVerifiedStudent(null);
    setIsLookingUp(true);

    try {
      const res = await lookupStudentBySyncKeyAction(syncKeyInput);
      if (!res.success || !res.student) {
        setLookupError(res.error ?? "Invalid or unknown StudyOS Sync Key.");
      } else {
        setVerifiedStudent(res.student);
      }
    } catch {
      setLookupError("Network error while verifying Sync Key.");
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleConnectStudent = async () => {
    if (!verifiedStudent || isConnecting) return;

    setLookupError(null);
    setIsConnecting(true);

    try {
      const res = await connectStudentToInstituteAction({
        studentId: verifiedStudent.id,
        batchId: selectedBatchId || null,
        rollNo,
      });

      if (!res.success) {
        setLookupError(res.error ?? "Failed to connect student.");
      } else {
        const connectedName = verifiedStudent.fullName;
        setConnectModalOpen(false);
        setVerifiedStudent(null);
        setSyncKeyInput("");
        setRollNo("");
        showToast(
          res.message ?? `${connectedName} connected to ${institute.name}!`,
          "success",
        );
        router.refresh();
      }
    } catch {
      setLookupError("Network error while connecting student.");
    } finally {
      setIsConnecting(false);
    }
  };

  const openEditModal = (st: ConnectedStudentRow) => {
    setOpenMenuStudentId(null);
    setEditTarget(st);
    setEditRollDraft(st.rollNo ?? "");
    setEditBatchIds(st.batches.map((b) => b.id));
  };

  const toggleEditBatchId = (batchId: string) => {
    setEditBatchIds((prev) =>
      prev.includes(batchId)
        ? prev.filter((id) => id !== batchId)
        : [...prev, batchId],
    );
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      const res = await updateStudentBatchesAndRollAction({
        studentId: editTarget.studentId,
        rollNo: editRollDraft,
        batchIds: editBatchIds,
      });
      if (!res.success) {
        showToast(res.error ?? "Unable to update student details.", "error");
      } else {
        setEditTarget(null);
        showToast(res.message ?? "Student details updated!", "success");
        router.refresh();
      }
    } catch {
      showToast("Network error while saving student changes.", "error");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const openNudgeModal = (st: ConnectedStudentRow) => {
    setOpenMenuStudentId(null);
    setNudgeTarget(st);
    setNudgeTitle("");
    setNudgeMessage("");
    setNudgeError(null);
  };

  const handleSendNudge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nudgeTarget || isSendingNudge) return;
    setNudgeError(null);
    setIsSendingNudge(true);
    try {
      const res = await sendPersonalStudentPushAction({
        studentId: nudgeTarget.studentId,
        title: nudgeTitle,
        message: nudgeMessage,
      });
      if (!res.success) {
        setNudgeError(res.error ?? "Failed to send nudge.");
      } else {
        setNudgeTarget(null);
        showToast(res.message ?? "Personal nudge sent!", "success");
      }
    } catch {
      setNudgeError("Network error while sending push notification.");
    } finally {
      setIsSendingNudge(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget || isDisconnecting) return;
    setIsDisconnecting(true);
    try {
      const res = await removeStudentFromInstituteAction(
        disconnectTarget.studentId,
      );
      if (!res.success) {
        showToast(res.error ?? "Failed to disconnect student.", "error");
      } else {
        const name = disconnectTarget.fullName;
        setDisconnectTarget(null);
        showToast(`${name} disconnected from ${institute.name}.`, "success");
        router.refresh();
      }
    } catch {
      showToast("Network error while disconnecting student.", "error");
    } finally {
      setIsDisconnecting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Action Bar */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Student Directory
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Manage connected students, monitor self-study momentum, and inspect 360&deg; dossiers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleCopyInviteLink("header")}
            className="inline-flex h-10 items-center gap-2 rounded-2xl border border-cyan-400/35 bg-cyan-500/12 px-3.5 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/22 cursor-pointer"
          >
            {copiedHeaderInvite ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-cyan-300" />
            )}
            <span>
              {copiedHeaderInvite ? "Copied Link" : "Copy Invite Link"}
            </span>
            <span className="hidden rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-cyan-200 sm:inline">
              {institute.joinCode}
            </span>
          </button>

          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.05] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-violet-400/45 hover:text-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-300" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={openConnectModal}
            className="inline-flex h-10 items-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] transition-transform hover:scale-[1.02] cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            <span>Connect Student</span>
          </button>
        </div>
      </div>

      {/* Empty State when 0 Students Connected */}
      {students.length === 0 ? (
        <section className="glass-card relative overflow-hidden rounded-3xl p-10 text-center sm:p-14">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-16 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent"
          />

          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-400/40 bg-gradient-to-br from-violet-500/25 to-cyan-500/20 text-cyan-200 shadow-[0_0_28px_rgba(139,92,246,0.35)]">
            <UserPlus className="h-7 w-7" />
          </div>

          <h2 className="mt-5 text-lg font-bold text-white sm:text-xl">
            No Students Connected Yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-400 sm:text-sm">
            Connect your first student using their StudyOS Sync Key or share your invite link to auto-sync timetables, homework, and coaching tests.
          </p>

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={openConnectModal}
              className="inline-flex h-11 items-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-6 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.5)] transition-transform hover:scale-[1.02] cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              <span>Connect Student</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* 4 Compact KPI Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  Total Students
                </span>
                <Users className="h-4 w-4 text-violet-300" />
              </div>
              <p className="mt-2.5 font-mono text-2xl font-bold text-white">
                {kpis.total}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Across {batches.length} coaching batch
                {batches.length === 1 ? "" : "es"}
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  Active Today
                </span>
                <Sparkles className="h-4 w-4 text-emerald-300" />
              </div>
              <p className="mt-2.5 font-mono text-2xl font-bold text-white">
                {kpis.activeToday}
              </p>
              <p className="mt-1 text-[11px] text-emerald-300">
                {kpis.activeTodayPct}% studied today (IST)
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  Avg 7d Self-Study
                </span>
                <Clock className="h-4 w-4 text-cyan-300" />
              </div>
              <p className="mt-2.5 font-mono text-2xl font-bold text-white">
                {kpis.avgHours7d}h
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Weekly average per student
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  Needs Attention
                </span>
                <AlertTriangle className="h-4 w-4 text-amber-300" />
              </div>
              <p className="mt-2.5 font-mono text-2xl font-bold text-white">
                {kpis.needsAttention}
              </p>
              <p className="mt-1 text-[11px] text-amber-200/80">
                &lt;1h focus (7d) or pending tasks
              </p>
            </div>
          </div>

          {/* Batch Filter Pills + Search + Student Directory */}
          <section className="glass-card rounded-3xl p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-3.5 border-b border-white/[0.08] pb-4 lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBatchFilter("all");
                    setAttentionOnly(false);
                  }}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    batchFilter === "all" && !attentionOnly
                      ? "border-cyan-400/50 bg-cyan-500/20 text-white shadow-[0_0_14px_rgba(34,211,238,0.25)]"
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:text-white",
                  )}
                >
                  All ({students.length})
                </button>

                {batches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBatchFilter(b.id)}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                      batchFilter === b.id
                        ? "border-violet-400/55 bg-violet-500/25 text-white shadow-[0_0_14px_rgba(139,92,246,0.3)]"
                        : "border-white/10 bg-white/[0.04] text-slate-300 hover:text-white",
                    )}
                  >
                    {b.name} ({b.enrolledCount})
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setAttentionOnly((prev) => !prev)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    attentionOnly
                      ? "border-amber-400/55 bg-amber-500/20 text-amber-100"
                      : "border-white/10 bg-white/[0.04] text-slate-300 hover:text-white",
                  )}
                >
                  <AlertTriangle className="h-3 w-3 text-amber-300" />
                  <span>Needs Attention ({kpis.needsAttention})</span>
                </button>
              </div>

              <div className="relative w-full lg:w-68">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search name, class, or roll #..."
                  className="h-9 w-full rounded-xl border border-white/10 bg-white/[0.04] pr-3 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/55 focus:outline-none"
                />
              </div>
            </div>

            {filteredStudents.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-xs font-semibold text-slate-300">
                  No connected students match the active filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setBatchFilter("all");
                    setAttentionOnly(false);
                    setSearchFilter("");
                  }}
                  className="mt-3 inline-flex h-8 items-center rounded-xl border border-white/15 bg-white/[0.05] px-3 text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredStudents.map((st) => {
                  const isMenuOpen = openMenuStudentId === st.studentId;
                  const isAttention =
                    st.focusMinutes7d < 60 || st.pendingBroadcastTasks > 0;
                  const lastActiveLabel = formatLastActiveLabel(
                    st.lastStudyDate,
                    todayIstKey,
                    timeZone,
                  );

                  return (
                    <div
                      key={st.studentId}
                      className={cn(
                        "glass-subcard relative flex flex-col justify-between gap-4 rounded-2xl p-4 transition-colors sm:flex-row sm:items-center",
                        isMenuOpen && "z-30 border-violet-400/35",
                      )}
                    >
                      <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
                        <Link
                          href={`/institute/students/${st.studentId}`}
                          className={cn(
                            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border text-xs font-bold tracking-tight transition-transform hover:scale-105",
                            AVATAR_STYLES[st.avatarColor],
                          )}
                        >
                          {getInitials(st.fullName)}
                        </Link>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/institute/students/${st.studentId}`}
                              className="truncate text-sm font-bold text-white transition-colors hover:text-cyan-300"
                            >
                              {st.fullName}
                            </Link>
                            {st.rollNo && (
                              <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] text-slate-200">
                                #{st.rollNo}
                              </span>
                            )}
                            {st.className && (
                              <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                                {st.className}
                              </span>
                            )}
                            {isAttention && (
                              <span className="rounded-full border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                Needs Attention
                              </span>
                            )}
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-slate-400">
                            <span className="inline-flex items-center gap-1 font-mono text-violet-200">
                              <Clock className="h-3 w-3 text-cyan-300" />
                              {(st.focusMinutes7d / 60).toFixed(1)}h self-study (7d)
                            </span>
                            <span>
                              Tasks:{" "}
                              <strong className="font-mono text-emerald-300">
                                {st.completedBroadcastTasks} done
                              </strong>{" "}
                              /{" "}
                              <strong
                                className={cn(
                                  "font-mono",
                                  st.pendingBroadcastTasks > 0
                                    ? "text-amber-300"
                                    : "text-slate-300",
                                )}
                              >
                                {st.pendingBroadcastTasks} pending
                              </strong>
                            </span>
                            <span
                              className={cn(
                                lastActiveLabel === "Active today"
                                  ? "text-emerald-300"
                                  : "text-slate-400",
                              )}
                            >
                              {lastActiveLabel}
                            </span>
                          </div>

                          {st.batches.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {st.batches.map((b) => (
                                <span
                                  key={b.id}
                                  className="inline-flex items-center gap-1 rounded-lg border border-violet-400/25 bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-200"
                                >
                                  <CalendarRange className="h-2.5 w-2.5 text-cyan-300" />
                                  {b.name}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                        <Link
                          href={`/institute/students/${st.studentId}`}
                          className="inline-flex h-8 items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/12 px-3 text-[11px] font-semibold text-cyan-200 transition-colors hover:border-cyan-300/55 hover:bg-cyan-500/22"
                        >
                          <span>View 360&deg; Report</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>

                        {/* Overflow Menu (Edit Batch/Roll, Send Nudge, Disconnect) */}
                        <div
                          className="relative"
                          data-student-menu={st.studentId}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuStudentId((prev) =>
                                prev === st.studentId ? null : st.studentId,
                              )
                            }
                            aria-label={`More actions for ${st.fullName}`}
                            aria-expanded={isMenuOpen}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-slate-300 transition-colors hover:border-violet-400/45 hover:text-white cursor-pointer"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute right-0 top-9 z-40 w-48 overflow-hidden rounded-2xl border border-white/15 bg-[#0b1124]/95 p-1.5 shadow-[0_18px_40px_rgba(2,6,23,0.85)] backdrop-blur-xl">
                              <button
                                type="button"
                                onClick={() => openEditModal(st)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5 text-violet-300" />
                                <span>Edit Batch &amp; Roll No</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => openNudgeModal(st)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white cursor-pointer"
                              >
                                <Send className="h-3.5 w-3.5 text-cyan-300" />
                                <span>Send Nudge</span>
                              </button>

                              <div className="my-1 border-t border-white/[0.08]" />

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuStudentId(null);
                                  setDisconnectTarget(st);
                                }}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Disconnect</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Modal 1: Dedicated Connect Student Modal */}
      <Modal
        open={connectModalOpen}
        onClose={() => {
          if (!isLookingUp && !isConnecting) setConnectModalOpen(false);
        }}
        title="Connect Student"
        description="Enter the student's StudyOS Sync Key to link their account and sync batch schedules."
        className="max-w-lg border-white/15 bg-[#0a0f22]"
      >
        <div className="space-y-4">
          {lookupError && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
              {lookupError}
            </div>
          )}

          {/* Step 1: Immediate Sync Key Verification */}
          <form onSubmit={handleVerifyKey} className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-300">
              Student Sync Key
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-cyan-300" />
                <input
                  type="text"
                  autoFocus
                  value={syncKeyInput}
                  onChange={(e) => {
                    setSyncKeyInput(e.target.value.toUpperCase());
                    setLookupError(null);
                  }}
                  placeholder="SOS-XXXX-XXX"
                  className="h-11 w-full rounded-xl border border-white/15 bg-white/[0.04] pr-3 pl-9 font-mono text-sm tracking-wider text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-500 focus:border-cyan-400/65 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isLookingUp || !syncKeyInput.trim()}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-4 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/30 disabled:opacity-50 cursor-pointer"
              >
                {isLookingUp ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Verify Key</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Step 2: Verified Student Confirmation Card */}
          {verifiedStudent && (
            <div className="space-y-4 rounded-2xl border border-violet-400/40 bg-violet-500/[0.08] p-4">
              <div className="flex items-center gap-3 border-b border-white/[0.08] pb-3.5">
                <div
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-sm font-bold",
                    AVATAR_STYLES[verifiedStudent.avatarColor],
                  )}
                >
                  {getInitials(verifiedStudent.fullName)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span className="truncate text-sm font-bold text-white">
                      {verifiedStudent.fullName}
                    </span>
                    {verifiedStudent.alreadyConnected && (
                      <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Already Connected
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-300">
                    {verifiedStudent.className || "Student"}
                    {verifiedStudent.schoolName
                      ? ` • ${verifiedStudent.schoolName}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Assign Coaching Batch (Optional)
                  </label>
                  <select
                    value={selectedBatchId}
                    onChange={(e) => setSelectedBatchId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#0d1428] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
                  >
                    <option value="">No batch yet (Connect only)</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.subjectName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Roll Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    maxLength={40}
                    placeholder="e.g. 104"
                    className="h-10 w-full rounded-xl border border-white/[0.12] bg-white/[0.04] px-3 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={isConnecting}
                onClick={handleConnectStudent}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.45)] hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                {isConnecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                <span>Connect Student</span>
              </button>
            </div>
          )}

          {/* Footer Helper: Alternative Invite Link */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3.5 text-[11px] text-slate-400">
            <div className="min-w-0">
              <span className="text-slate-400">Or share invite link: </span>
              <span className="font-mono text-cyan-300">
                /join/{institute.joinCode}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleCopyInviteLink("modal")}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/12 px-2.5 text-[11px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/22 cursor-pointer"
            >
              {copiedModalInvite ? (
                <Check className="h-3 w-3 text-emerald-300" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copiedModalInvite ? "Copied" : "Copy Link"}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal 2: Edit Batch & Roll No */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => {
          if (!isSavingEdit) setEditTarget(null);
        }}
        title={
          editTarget ? `Edit Student • ${editTarget.fullName}` : "Edit Student"
        }
        description="Update roll number and synced coaching batches. Enrolled batches immediately update the student's timetable."
        className="max-w-lg border-white/15 bg-[#0a0f22]"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Roll Number
            </label>
            <input
              type="text"
              value={editRollDraft}
              onChange={(e) => setEditRollDraft(e.target.value)}
              maxLength={40}
              placeholder="e.g. 104"
              className="h-10 w-full rounded-xl border border-white/15 bg-white/[0.04] px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Enrolled Coaching Batches
            </label>
            {batches.length === 0 ? (
              <p className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-3 text-xs text-slate-400">
                No coaching batches created yet.
              </p>
            ) : (
              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {batches.map((b) => {
                  const checked = editBatchIds.includes(b.id);
                  return (
                    <label
                      key={b.id}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs transition-colors cursor-pointer",
                        checked
                          ? "border-violet-400/45 bg-violet-500/15 text-white"
                          : "border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEditBatchId(b.id)}
                          className="h-4 w-4 rounded border-white/25 bg-[#0d1428] accent-violet-500"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{b.name}</p>
                          <p className="truncate text-[10px] text-slate-400">
                            {b.subjectName} &bull; {b.startTime}–{b.endTime}
                          </p>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isSavingEdit}
              onClick={() => setEditTarget(null)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingEdit}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {isSavingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 3: Send Personal Nudge */}
      <Modal
        open={Boolean(nudgeTarget)}
        onClose={() => {
          if (!isSendingNudge) setNudgeTarget(null);
        }}
        title={
          nudgeTarget ? `Send Nudge • ${nudgeTarget.fullName}` : "Send Nudge"
        }
        description="Sends an instant in-app alert and lock-screen push notification to this student."
        className="max-w-lg border-white/15 bg-[#0a0f22]"
      >
        <form onSubmit={handleSendNudge} className="space-y-4">
          {nudgeError && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              {nudgeError}
            </div>
          )}

          <div>
            <p className="mb-2 text-[11px] font-medium text-slate-400">
              Quick Presets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {NUDGE_PRESETS.map((preset) => (
                <button
                  key={preset.chip}
                  type="button"
                  onClick={() => {
                    setNudgeTitle(preset.title);
                    setNudgeMessage(preset.message);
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
              value={nudgeTitle}
              onChange={(e) => setNudgeTitle(e.target.value)}
              placeholder="e.g. Quick Study Check-In"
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
              value={nudgeMessage}
              onChange={(e) => setNudgeMessage(e.target.value)}
              placeholder="Write your personalized reminder or encouragement..."
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isSendingNudge}
              onClick={() => setNudgeTarget(null)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSendingNudge}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-cyan-400/45 bg-gradient-to-r from-cyan-600 to-violet-600 px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {isSendingNudge ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <BellRing className="h-3.5 w-3.5" />
              )}
              <span>Send Push Now</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 4: Safe Disconnect Confirmation Modal */}
      <Modal
        open={Boolean(disconnectTarget)}
        onClose={() => {
          if (!isDisconnecting) setDisconnectTarget(null);
        }}
        title="Disconnect Student"
        description="This removes coaching batch timetables from the student's StudyOS account without deleting their personal data."
        className="max-w-md border-rose-400/25 bg-[#0a0f22]"
      >
        <div className="space-y-4">
          <p className="rounded-xl border border-rose-400/25 bg-rose-500/[0.08] p-3.5 text-xs leading-relaxed text-rose-100">
            Are you sure you want to disconnect{" "}
            <strong className="text-white">
              {disconnectTarget?.fullName}
            </strong>{" "}
            from {institute.name}? They can rejoin anytime using your Sync Key or invite link.
          </p>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-3">
            <button
              type="button"
              disabled={isDisconnecting}
              onClick={() => setDisconnectTarget(null)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDisconnecting}
              onClick={handleConfirmDisconnect}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/20 px-4 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-60 cursor-pointer"
            >
              {isDisconnecting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>Disconnect Student</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
