"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Clock,
  Loader2,
  Megaphone,
  Plus,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import type { BroadcastTargetMode } from "@/lib/institute/sync-helpers";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast-provider";
import { TargetAudiencePicker } from "@/components/institute/target-audience-picker";
import {
  createNoticeBroadcastAction,
  deleteNoticeBroadcastAction,
  type InstituteNoticesData,
  type SentNoticeItem,
} from "@/lib/actions/institute-notices";

const NOTICE_TEMPLATES = [
  {
    chip: "⏰ Extra Class Tomorrow",
    title: "Extra Doubt-Clearing Class Tomorrow",
    message:
      "Tomorrow's extra revision and doubt-clearing session is scheduled in the evening batch. Please review key formulas before attending.",
    priority: "medium" as const,
  },
  {
    chip: "📝 Test Syllabus Updated",
    title: "Important: Test Syllabus Updated",
    message:
      "The syllabus chapters for the upcoming coaching test have been updated. Open StudyOS Exams to check your updated chapter checklist.",
    priority: "high" as const,
  },
  {
    chip: "🎉 Holiday / Schedule Change",
    title: "Class Schedule Update Notice",
    message:
      "Regular evening classes are rescheduled for the upcoming holiday. Use the time for focused self-study blocks in StudyOS.",
    priority: "medium" as const,
  },
];

function formatDateTimeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Just now";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function InstituteNoticesManager({
  data,
}: {
  data: InstituteNoticesData;
}) {
  const router = useRouter();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [priority, setPriority] = React.useState<"medium" | "high">("medium");
  const [targetMode, setTargetMode] =
    React.useState<BroadcastTargetMode>("all");
  const [batchId, setBatchId] = React.useState(data.batches[0]?.id ?? "");
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<string[]>(
    [],
  );
  const [isSending, setIsSending] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<SentNoticeItem | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const openModal = () => {
    setTitle("");
    setMessage("");
    setPriority("medium");
    setTargetMode("all");
    setBatchId(data.batches[0]?.id ?? "");
    setSelectedStudentIds([]);
    setFormError(null);
    setModalOpen(true);
  };

  const handleBroadcastNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;

    setFormError(null);
    setIsSending(true);
    try {
      const res = await createNoticeBroadcastAction({
        title,
        message,
        priority,
        targetMode,
        batchId: targetMode === "batch" ? batchId : undefined,
        selectedStudentIds:
          targetMode === "selected" ? selectedStudentIds : undefined,
      });

      if (!res.success) {
        setFormError(res.error ?? "Failed to broadcast notice.");
      } else {
        setModalOpen(false);
        showToast(res.message ?? "Notice broadcasted!", "success");
        router.refresh();
      }
    } catch {
      setFormError("Network error while broadcasting notice.");
    } finally {
      setIsSending(false);
    }
  };

  const handleConfirmDeleteNotice = async () => {
    if (!deleteTarget || deletingId) return;
    setDeletingId(deleteTarget.id);
    try {
      const res = await deleteNoticeBroadcastAction(deleteTarget.id);
      if (res.success) {
        showToast(res.message ?? "Notice deleted.", "success");
        setDeleteTarget(null);
        router.refresh();
      } else {
        showToast(res.error ?? "Unable to delete notice.", "error");
      }
    } catch {
      showToast("Network error while deleting notice.", "error");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Notices &amp; Lock-Screen Push Hub
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Send urgent announcements straight to students&apos; lock screens
            and monitor live student join &amp; sync alerts for{" "}
            {data.institute.name}.
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.5)] hover:scale-[1.02] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Broadcast New Notice</span>
        </button>
      </div>

      {/* Split Layout: Left Sent Coaching Notices (7) / Right Teacher Activity Feed (5) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Sent Coaching Notices */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/15 text-violet-300">
                <Megaphone className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Sent Coaching Notices ({data.notices.length})
                </h2>
                <p className="text-xs text-slate-400">
                  Delivered to student notification feeds &amp; lock screens
                </p>
              </div>
            </div>
          </div>

          {data.notices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Send className="h-9 w-9 text-violet-300" />
              <p className="mt-3 text-sm font-bold text-white">
                No Notices Broadcasted Yet
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Use &ldquo;Broadcast New Notice&rdquo; to send extra class
                alerts, schedule changes, or urgent exam updates to your batch.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3.5">
              {data.notices.map((notice) => {
                const isUrgent = notice.priority === "high";
                const audienceLabel =
                  notice.targetMode === "batch"
                    ? notice.batchName || "Specific Batch"
                    : notice.targetMode === "selected"
                      ? `${notice.recipientCount} Selected`
                      : "All Students";

                return (
                  <article
                    key={notice.id}
                    className={cn(
                      "glass-subcard rounded-2xl border p-4 transition-colors",
                      isUrgent
                        ? "border-rose-400/30 bg-rose-500/[0.05]"
                        : "border-white/[0.08]",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {isUrgent ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/45 bg-rose-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.28)]">
                              <AlertTriangle className="h-3 w-3" />
                              Urgent
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                              <Megaphone className="h-3 w-3" />
                              Announcement
                            </span>
                          )}

                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-slate-300">
                            <Users className="h-3 w-3 text-cyan-300" />
                            {audienceLabel}
                          </span>

                          <span className="rounded-full border border-violet-400/30 bg-violet-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-violet-200">
                            {notice.recipientCount}{" "}
                            {notice.recipientCount === 1
                              ? "recipient"
                              : "recipients"}
                          </span>
                        </div>

                        <h3 className="mt-2.5 text-sm font-bold text-white">
                          {notice.title}
                        </h3>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                          {notice.message}
                        </p>

                        <p className="mt-2.5 inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          <span suppressHydrationWarning>
                            {formatDateTimeLabel(notice.createdAt)}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={deletingId === notice.id}
                        onClick={() => setDeleteTarget(notice)}
                        aria-label={`Delete notice ${notice.title}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-400 transition-colors hover:border-rose-400/40 hover:text-rose-300 cursor-pointer"
                      >
                        {deletingId === notice.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Teacher Activity & Alert Feed */}
        <section className="glass-card rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  Teacher Activity Feed
                </h2>
                <p className="text-xs text-slate-400">
                  Recent joins &amp; institute alerts
                </p>
              </div>
            </div>

            <Link
              href="/institute/students"
              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-white"
            >
              <span>Students</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.activityFeed.length === 0 ? (
            <div className="py-12 text-center">
              <Bell className="mx-auto h-8 w-8 text-slate-500" />
              <p className="mt-2.5 text-xs font-semibold text-slate-300">
                No recent activity alerts yet
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Alerts appear here when students join via your invite link or
                batches sync.
              </p>
            </div>
          ) : (
            <div className="mt-4 max-h-[560px] space-y-2.5 overflow-y-auto pr-1">
              {data.activityFeed.map((item) => (
                <Link
                  key={item.id}
                  href={item.url || "/institute/students"}
                  className="glass-subcard group block rounded-2xl p-3.5 transition-all hover:border-cyan-400/35 hover:bg-white/[0.06]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {!item.isRead && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
                      )}
                      <p className="text-xs font-bold text-white group-hover:text-cyan-200">
                        {item.title}
                      </p>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-cyan-300" />
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {item.body}
                  </p>
                  <p className="mt-2 font-mono text-[10px] text-slate-500">
                    {formatDateTimeLabel(item.createdAt)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Broadcast Notice Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          if (!isSending) setModalOpen(false);
        }}
        title="Broadcast Lock-Screen Notice"
        description="Immediately triggers in-app feed notifications and mobile/desktop Web Push alerts."
        className="max-w-xl"
      >
        <form onSubmit={handleBroadcastNotice} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
              {formError}
            </div>
          )}

          {/* Quick Template Chips */}
          <div>
            <p className="mb-2 text-[11px] font-medium text-slate-400">
              Quick Coaching Templates
            </p>
            <div className="flex flex-wrap gap-1.5">
              {NOTICE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.chip}
                  type="button"
                  onClick={() => {
                    setTitle(tpl.title);
                    setMessage(tpl.message);
                    setPriority(tpl.priority);
                  }}
                  className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-200 transition-colors hover:bg-cyan-500/20 cursor-pointer"
                >
                  {tpl.chip}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Notice Title *
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Extra Physics Revision Class Tomorrow"
              className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Message Body *
            </label>
            <textarea
              rows={3}
              required
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write the exact update, timing, or instruction for your students..."
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Alert Priority
            </label>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/[0.08] bg-[#090e1c] p-1">
              <button
                type="button"
                onClick={() => setPriority("medium")}
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer",
                  priority === "medium"
                    ? "bg-gradient-to-r from-violet-600/80 to-indigo-600/80 text-white"
                    : "text-slate-400 hover:text-white",
                )}
              >
                📢 Standard Announcement
              </button>
              <button
                type="button"
                onClick={() => setPriority("high")}
                className={cn(
                  "rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer",
                  priority === "high"
                    ? "bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-[0_0_14px_rgba(244,63,94,0.35)]"
                    : "text-slate-400 hover:text-white",
                )}
              >
                🚨 Urgent Lock-Screen Alert
              </button>
            </div>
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
              disabled={isSending}
              onClick={() => setModalOpen(false)}
              className="h-9 rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSending}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {isSending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Send Broadcast</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Notice Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deletingId) setDeleteTarget(null);
        }}
        title="Delete Sent Notice"
        description="Removes this announcement record from your Coaching Notice History."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3.5 text-xs text-rose-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
            <p className="leading-relaxed">
              Delete notice{" "}
              <span className="font-bold text-white">
                {deleteTarget?.title}
              </span>
              ? This removes it from your sent notices archive.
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
              onClick={handleConfirmDeleteNotice}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/20 px-4 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 disabled:opacity-60 cursor-pointer"
            >
              {deletingId && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Delete Notice</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
