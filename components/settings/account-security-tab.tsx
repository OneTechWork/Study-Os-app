"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  Database,
  Download,
  KeyRound,
  Loader2,
  LogOut,
  RefreshCw,
  Trash2,
  Unlink,
} from "lucide-react";
import type { StudentSettingsData } from "@/lib/constants/settings";
import { resolveSafeTimeZone } from "@/lib/date-utils";
import {
  clearCompletedTasksAction,
  deleteAccountPermanentlyAction,
  exportStudyBackupAction,
  resetFocusLogsAction,
} from "@/lib/actions/profile";
import {
  disconnectInstituteAction,
  rotateStudentSyncKeyAction,
} from "@/lib/actions/student-sync";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/ui/modal";
import { cleanupBrowserPushBeforeSignOut } from "@/components/layout/push-notifications-context";
import type { SettingsBanner } from "./settings-shared";

export interface AccountSecurityTabProps {
  profile: StudentSettingsData;
  timeZone?: string;
  onBanner: (banner: SettingsBanner) => void;
}

export function AccountSecurityTab({
  profile,
  timeZone,
  onBanner,
}: AccountSecurityTabProps) {
  const router = useRouter();

  const [syncKey, setSyncKey] = React.useState(
    profile.studentSyncKey ?? "Not generated yet",
  );
  const [copiedKey, setCopiedKey] = React.useState(false);
  const [isRotatingKey, setIsRotatingKey] = React.useState(false);
  const [disconnectingId, setDisconnectingId] = React.useState<string | null>(
    null,
  );
  const [confirmDisconnectInst, setConfirmDisconnectInst] = React.useState<{
    id: string;
    instituteName: string;
  } | null>(null);

  const [isExporting, setIsExporting] = React.useState(false);
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  const [dangerAction, setDangerAction] = React.useState<
    "clear_tasks" | "reset_sessions" | null
  >(null);
  const [isExecutingDanger, setIsExecutingDanger] = React.useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [isDeletingAccount, setIsDeletingAccount] = React.useState(false);

  const memberSince = React.useMemo(() => {
    const parsed = new Date(profile.createdAt);
    if (Number.isNaN(parsed.getTime())) return "2026";
    return parsed.toLocaleDateString("en-US", {
      timeZone: resolveSafeTimeZone(timeZone),
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }, [profile.createdAt, timeZone]);

  const handleCopySyncKey = async () => {
    if (!profile.studentSyncKey && syncKey === "Not generated yet") return;
    try {
      await navigator.clipboard.writeText(syncKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      onBanner({
        type: "error",
        message: "Unable to copy Sync Key to clipboard.",
      });
    }
  };

  const handleRotateSyncKey = async () => {
    if (isRotatingKey) return;
    onBanner(null);
    setIsRotatingKey(true);
    try {
      const result = await rotateStudentSyncKeyAction();
      if (!result.success || !result.syncKey) {
        onBanner({
          type: "error",
          message: result.error ?? "Failed to rotate Sync Key.",
        });
        return;
      }
      setSyncKey(result.syncKey);
      onBanner({
        type: "success",
        message: result.message ?? "Student Sync Key updated.",
      });
      router.refresh();
    } catch {
      onBanner({
        type: "error",
        message: "Network error while generating Sync Key.",
      });
    } finally {
      setIsRotatingKey(false);
    }
  };

  const handleDisconnectInstitute = async (linkId: string) => {
    if (disconnectingId) return;
    onBanner(null);
    setDisconnectingId(linkId);
    try {
      const result = await disconnectInstituteAction(linkId);
      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to disconnect institute.",
        });
        return;
      }
      onBanner({
        type: "success",
        message: result.message ?? "Institute disconnected.",
      });
      router.refresh();
    } catch {
      onBanner({
        type: "error",
        message: "Network error while disconnecting institute.",
      });
    } finally {
      setDisconnectingId(null);
      setConfirmDisconnectInst(null);
    }
  };

  const performClientSignOut = async (clearLocalVault = false) => {
    if (clearLocalVault) {
      try {
        window.localStorage.removeItem(`studyos_vault_v1_${profile.id}`);
      } catch {
        // Ignore storage access errors
      }
    }
    await cleanupBrowserPushBeforeSignOut();
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign("/login");
  };

  const handleExportBackup = async () => {
    if (isExporting) return;

    onBanner(null);
    setIsExporting(true);
    try {
      const result = await exportStudyBackupAction();
      if (!result.success || !result.backupJson || !result.filename) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to generate backup.",
        });
        return;
      }

      const blob = new Blob([result.backupJson], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      onBanner({
        type: "success",
        message: `Downloaded ${result.filename}`,
      });
    } catch {
      onBanner({
        type: "error",
        message: "Failed to download workspace backup.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmDangerAction = async () => {
    if (!dangerAction || isExecutingDanger) return;

    setIsExecutingDanger(true);
    onBanner(null);
    try {
      const result =
        dangerAction === "clear_tasks"
          ? await clearCompletedTasksAction()
          : await resetFocusLogsAction();

      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Action failed.",
        });
      } else {
        onBanner({
          type: "success",
          message: result.message ?? "Workspace updated.",
        });
        router.refresh();
      }
    } catch {
      onBanner({
        type: "error",
        message: "Network error while executing action.",
      });
    } finally {
      setIsExecutingDanger(false);
      setDangerAction(null);
    }
  };

  const handlePermanentAccountDelete = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isDeletingAccount || deleteConfirmText.trim() !== "DELETE") return;

    setIsDeletingAccount(true);
    onBanner(null);

    try {
      const result = await deleteAccountPermanentlyAction(deleteConfirmText);
      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to delete account.",
        });
        setDeleteModalOpen(false);
        setIsDeletingAccount(false);
        return;
      }

      await performClientSignOut(true);
    } catch {
      onBanner({
        type: "error",
        message: "Network error while deleting account.",
      });
      setDeleteModalOpen(false);
      setIsDeletingAccount(false);
    }
  };

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await performClientSignOut(false);
    } catch {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Student Sync Key & Institute Connection Card */}
      <section className="glass-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-cyan-500/15 blur-2xl"
        />

        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.22)]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Student Sync Key &amp; Coaching Link
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Share this key with your coaching teacher to receive batch
                schedules, homework &amp; test alerts
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <div className="flex h-10 min-w-[190px] flex-1 items-center rounded-2xl border border-cyan-400/30 bg-white/[0.04] px-4 font-mono text-sm font-bold tracking-[0.18em] text-cyan-200 select-all">
            {syncKey}
          </div>

          <button
            type="button"
            onClick={handleCopySyncKey}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-cyan-400/40 bg-cyan-500/15 px-4 text-xs font-semibold text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.22)] transition-all hover:bg-cyan-500/25 cursor-pointer"
          >
            {copiedKey ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Key</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isRotatingKey}
            onClick={handleRotateSyncKey}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-white/[0.12] bg-white/[0.05] px-3.5 text-xs font-semibold text-slate-200 transition-all hover:border-violet-400/45 hover:bg-white/[0.1] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-violet-300 ${isRotatingKey ? "animate-spin" : ""}`}
            />
            <span>{isRotatingKey ? "Generating..." : "New Key"}</span>
          </button>
        </div>

        <div className="mt-4 border-t border-white/[0.08] pt-4">
          <p className="text-xs font-semibold text-slate-300">
            Connected Institutes ({profile.connectedInstitutes.length})
          </p>

          {profile.connectedInstitutes.length === 0 ? (
            <p className="mt-1.5 text-xs text-slate-400">
              No coaching institute connected yet. Your Study Vault notes &amp;
              personal tasks always stay 100% private.
            </p>
          ) : (
            <div className="mt-2.5 space-y-2">
              {profile.connectedInstitutes.map((inst) => (
                <div
                  key={inst.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Building2 className="h-4 w-4 shrink-0 text-violet-300" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">
                        {inst.instituteName}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {inst.city ? `${inst.city} • ` : ""}
                        {inst.rollNo
                          ? `Roll No: ${inst.rollNo}`
                          : "Active Batch Sync"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={disconnectingId === inst.id}
                    onClick={() =>
                      setConfirmDisconnectInst({
                        id: inst.id,
                        instituteName: inst.instituteName,
                      })
                    }
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/10 px-2.5 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                  >
                    {disconnectingId === inst.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Unlink className="h-3 w-3" />
                    )}
                    <span>Disconnect</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Workspace Backup & Session Card */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-violet-400/35 bg-violet-500/15 text-violet-300 shadow-[0_0_18px_rgba(139,92,246,0.25)]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Export StudyOS Backup
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Download a complete JSON snapshot of your subjects, timetable,
                tasks, exams, and focus logs
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportBackup}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl border border-violet-400/40 bg-violet-500/15 px-4 text-xs font-semibold text-violet-200 shadow-[0_0_16px_rgba(139,92,246,0.28)] transition-all hover:bg-violet-500/25 disabled:opacity-50 cursor-pointer"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Preparing...</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>Export JSON</span>
              </>
            )}
          </button>
        </div>

        <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-400">
            Member since <span className="text-slate-200">{memberSince}</span> •
            Protected by PostgreSQL Row-Level Security
          </p>

          <button
            type="button"
            disabled={isSigningOut}
            onClick={handleSignOut}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.05] px-4 text-xs font-semibold text-white transition-all hover:border-violet-400/45 hover:bg-white/[0.1] disabled:opacity-50 cursor-pointer"
          >
            {isSigningOut ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Signing Out...</span>
              </>
            ) : (
              <>
                <LogOut className="h-3.5 w-3.5 text-violet-300" />
                <span>Sign Out</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="glass-card rounded-3xl border-rose-400/35 bg-gradient-to-br from-rose-500/[0.08] via-[#0f172a]/60 to-pink-500/[0.05] p-5 sm:p-6">
        <div className="border-b border-rose-400/20 pb-3.5">
          <h3 className="text-sm font-bold text-rose-300">Danger Zone</h3>
          <p className="mt-0.5 text-xs text-rose-200/75">
            Irreversible cleanup and permanent account deletion actions
          </p>
        </div>

        <div className="divide-y divide-rose-400/15">
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-white">
                Clear Completed Homework &amp; Tasks
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Permanently removes all tasks marked as completed
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDangerAction("clear_tasks")}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 transition-all hover:bg-rose-500/25 hover:text-white cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Completed</span>
            </button>
          </div>

          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-white">
                Reset All Focus Session Logs
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Deletes all recorded focus hours and resets analytics charts to
                zero
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDangerAction("reset_sessions")}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 transition-all hover:bg-rose-500/25 hover:text-white cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Reset Focus Logs</span>
            </button>
          </div>

          <div className="flex flex-col justify-between gap-3 pt-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-rose-300">
                Delete Account Permanently
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Permanently deletes your profile, subjects, timetable, tasks,
                exams, and login access
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setDeleteConfirmText("");
                setDeleteModalOpen(true);
              }}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-400/50 bg-gradient-to-r from-rose-600 to-pink-600 px-3.5 text-xs font-semibold text-white shadow-[0_0_18px_rgba(244,63,94,0.4)] transition-all hover:from-rose-500 hover:to-pink-500 cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Delete Account</span>
            </button>
          </div>
        </div>
      </section>

      {/* Disconnect Institute Confirmation Modal */}
      <Modal
        open={Boolean(confirmDisconnectInst)}
        onClose={() => {
          if (!disconnectingId) setConfirmDisconnectInst(null);
        }}
        title="Disconnect Coaching Institute"
        description="Your personal Study Vault, private tasks, and study logs will remain untouched."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            Disconnect from{" "}
            <span className="font-semibold text-white">
              {confirmDisconnectInst?.instituteName}
            </span>
            ? This removes synced coaching batches and batch timetable classes
            from your schedule.
          </p>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={Boolean(disconnectingId)}
              onClick={() => setConfirmDisconnectInst(null)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(disconnectingId)}
              onClick={() => {
                if (confirmDisconnectInst) {
                  void handleDisconnectInstitute(confirmDisconnectInst.id);
                }
              }}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-rose-400/45 bg-gradient-to-r from-rose-600 to-pink-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] transition-all hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 cursor-pointer"
            >
              {disconnectingId ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Disconnecting...</span>
                </>
              ) : (
                "Disconnect"
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* Partial Data Reset Confirmation Modal */}
      <Modal
        open={Boolean(dangerAction)}
        onClose={() => {
          if (!isExecutingDanger) setDangerAction(null);
        }}
        title={
          dangerAction === "clear_tasks"
            ? "Clear Completed Tasks"
            : "Reset All Focus Session Logs"
        }
        description="This action permanently deletes records from your PostgreSQL database."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            {dangerAction === "clear_tasks"
              ? "Are you sure you want to permanently delete all personal completed tasks? Pending tasks and coaching-assigned homework will not be affected."
              : "Are you sure you want to delete all logged study sessions? Your weekly progress bars and analytics charts will reset to 0h."}
          </p>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isExecutingDanger}
              onClick={() => setDangerAction(null)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isExecutingDanger}
              onClick={handleConfirmDangerAction}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-rose-400/45 bg-gradient-to-r from-rose-600 to-pink-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] transition-all hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 cursor-pointer"
            >
              {isExecutingDanger ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                "Confirm Delete"
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* Permanent Account Delete Modal */}
      <Modal
        open={deleteModalOpen}
        onClose={() => {
          if (!isDeletingAccount) setDeleteModalOpen(false);
        }}
        title="Permanently Delete StudyOS Account"
        description="This action cannot be undone. All academic records and authentication credentials will be wiped."
      >
        <form onSubmit={handlePermanentAccountDelete} className="space-y-4">
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs leading-relaxed text-rose-200 backdrop-blur-md">
            Your account{" "}
            <span className="font-semibold text-white">{profile.email}</span>{" "}
            and all associated subjects, timetable slots, tasks, exams, and
            focus sessions will be erased immediately.
          </div>

          <div>
            <label
              htmlFor="confirm-delete-account"
              className="block text-xs font-medium text-slate-300"
            >
              Type{" "}
              <span className="font-mono font-bold text-rose-400">DELETE</span>{" "}
              to confirm
            </label>
            <input
              id="confirm-delete-account"
              type="text"
              required
              autoComplete="off"
              disabled={isDeletingAccount}
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-rose-400/60 focus:bg-white/[0.07] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={isDeletingAccount}
              onClick={() => setDeleteModalOpen(false)}
              className="inline-flex h-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isDeletingAccount || deleteConfirmText.trim() !== "DELETE"
              }
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-rose-400/50 bg-gradient-to-r from-rose-600 to-pink-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] transition-all hover:from-rose-500 hover:to-pink-500 disabled:opacity-50 cursor-pointer"
            >
              {isDeletingAccount ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Deleting Account...</span>
                </>
              ) : (
                "Permanently Delete Account"
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
