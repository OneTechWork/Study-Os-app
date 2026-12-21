"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Database,
  Download,
  Loader2,
  LogOut,
  Trash2,
} from "lucide-react";
import type { InstituteSettingsData } from "@/lib/queries/institute-settings";
import {
  clearInstituteBroadcastsAction,
  clearInstituteNoticesAction,
  deleteInstituteAccountPermanentlyAction,
  exportInstituteBackupAction,
} from "@/lib/actions/institute-settings";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/ui/modal";
import { cleanupBrowserPushBeforeSignOut } from "@/components/layout/push-notifications-context";
import type { SettingsBanner } from "@/components/settings/settings-shared";

export interface InstituteDataTabProps {
  data: InstituteSettingsData;
  onBanner: (banner: SettingsBanner) => void;
}

export function InstituteDataTab({ data, onBanner }: InstituteDataTabProps) {
  const router = useRouter();

  const [isExporting, setIsExporting] = React.useState(false);
  const [isSigningOut, setIsSigningOut] = React.useState(false);

  const [dangerAction, setDangerAction] = React.useState<
    "clear_notices" | "clear_broadcasts" | null
  >(null);
  const [isExecutingDanger, setIsExecutingDanger] = React.useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [isDeletingAccount, setIsDeletingAccount] = React.useState(false);

  const memberSince = React.useMemo(() => {
    const parsed = new Date(data.createdAt);
    if (Number.isNaN(parsed.getTime())) return "2026";
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }, [data.createdAt]);

  const performClientSignOut = async () => {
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
      const result = await exportInstituteBackupAction();
      if (!result.success || !result.backupJson || !result.filename) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to generate institute backup.",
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
        message: "Failed to download institute backup.",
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
        dangerAction === "clear_notices"
          ? await clearInstituteNoticesAction()
          : await clearInstituteBroadcastsAction();

      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Action failed.",
        });
      } else {
        onBanner({
          type: "success",
          message: result.message ?? "Institute data updated.",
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

  const handlePermanentDelete = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isDeletingAccount || deleteConfirmText.trim() !== "DELETE") return;

    setIsDeletingAccount(true);
    onBanner(null);

    try {
      const result =
        await deleteInstituteAccountPermanentlyAction(deleteConfirmText);
      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to delete institute account.",
        });
        setDeleteModalOpen(false);
        setIsDeletingAccount(false);
        return;
      }

      await performClientSignOut();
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
      await performClientSignOut();
    } catch {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Workspace Backup & Session Card */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-violet-400/35 bg-violet-500/15 text-violet-300 shadow-[0_0_18px_rgba(139,92,246,0.25)]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Export Institute Backup
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Download a complete JSON snapshot of your batches, student
                roster, enrollments, and broadcasts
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
            Institute active since{" "}
            <span suppressHydrationWarning className="text-slate-200">
              {memberSince}
            </span>{" "}
            • Protected by PostgreSQL Row-Level Security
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
            Irreversible coaching cleanup and permanent institute deletion
            actions
          </p>
        </div>

        <div className="divide-y divide-rose-400/15">
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-white">
                Clear Sent Coaching Notices
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Permanently removes past announcements sent from Notices &amp;
                Push Hub
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDangerAction("clear_notices")}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 transition-all hover:bg-rose-500/25 hover:text-white cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Notices</span>
            </button>
          </div>

          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-white">
                Clear Homework &amp; Test Broadcasts
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Removes coaching homework, routines &amp; test broadcasts
                (students&apos; personal tasks remain untouched)
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDangerAction("clear_broadcasts")}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 text-xs font-semibold text-rose-200 transition-all hover:bg-rose-500/25 hover:text-white cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Broadcasts</span>
            </button>
          </div>

          <div className="flex flex-col justify-between gap-3 pt-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-rose-300">
                Delete Institute &amp; Account Permanently
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Permanently deletes {data.institute.name}, batches, synced
                broadcasts, and your login credentials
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

      {/* Partial Data Reset Confirmation Modal */}
      <Modal
        open={Boolean(dangerAction)}
        onClose={() => {
          if (!isExecutingDanger) setDangerAction(null);
        }}
        title={
          dangerAction === "clear_notices"
            ? "Clear Sent Coaching Notices"
            : "Clear Homework & Test Broadcasts"
        }
        description="This action permanently deletes records from your PostgreSQL database."
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-300">
            {dangerAction === "clear_notices"
              ? "Are you sure you want to delete all coaching announcements sent from the Notices Hub? Homework and batches will not be affected."
              : "Are you sure you want to delete all institute homework sheets, daily routines, and test broadcasts? Student personal tasks and Study Vault data will not be affected."}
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
        title="Permanently Delete Institute Account"
        description="This action cannot be undone. Your coaching workspace and login credentials will be wiped."
      >
        <form onSubmit={handlePermanentDelete} className="space-y-4">
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs leading-relaxed text-rose-200 backdrop-blur-md">
            Your institute{" "}
            <span className="font-semibold text-white">
              {data.institute.name}
            </span>{" "}
            ({data.email}) along with all batches, join codes, broadcasts, and
            synced student schedules will be erased immediately.
          </div>

          <div>
            <label
              htmlFor="inst-confirm-delete"
              className="block text-xs font-medium text-slate-300"
            >
              Type{" "}
              <span className="font-mono font-bold text-rose-400">DELETE</span>{" "}
              to confirm
            </label>
            <input
              id="inst-confirm-delete"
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
