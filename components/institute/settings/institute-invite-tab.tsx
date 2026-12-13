"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  KeyRound,
  Layers,
  Link2,
  Loader2,
  RefreshCw,
  Users,
} from "lucide-react";
import { rotateInstituteJoinCodeAction } from "@/lib/actions/institute";
import type { InstituteSettingsData } from "@/lib/queries/institute-settings";
import type { SettingsBanner } from "@/components/settings/settings-shared";

export interface InstituteInviteTabProps {
  data: InstituteSettingsData;
  onBanner: (banner: SettingsBanner) => void;
}

export function InstituteInviteTab({
  data,
  onBanner,
}: InstituteInviteTabProps) {
  const router = useRouter();

  const [joinCode, setJoinCode] = React.useState(data.institute.joinCode);
  const [origin, setOrigin] = React.useState("");
  const [copiedCode, setCopiedCode] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [isRotating, setIsRotating] = React.useState(false);

  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  React.useEffect(() => {
    setJoinCode(data.institute.joinCode);
  }, [data.institute.joinCode]);

  const invitePath = `/join/${joinCode}`;
  const fullInviteUrl = origin ? `${origin}${invitePath}` : invitePath;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(joinCode);
      setCopiedCode(true);
      onBanner({ type: "success", message: "Institute Join Code copied!" });
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onBanner({ type: "error", message: "Unable to copy Join Code." });
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      const target =
        typeof window !== "undefined"
          ? `${window.location.origin}${invitePath}`
          : invitePath;
      await navigator.clipboard.writeText(target);
      setCopiedLink(true);
      onBanner({
        type: "success",
        message: "Shareable invite link copied! Paste into student WhatsApp groups.",
      });
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onBanner({ type: "error", message: "Unable to copy invite link." });
    }
  };

  const handleRotateCode = async () => {
    if (isRotating) return;
    onBanner(null);
    setIsRotating(true);
    try {
      const res = await rotateInstituteJoinCodeAction();
      if (!res.success || !res.joinCode) {
        onBanner({
          type: "error",
          message: res.error ?? "Unable to generate a new Join Code.",
        });
      } else {
        setJoinCode(res.joinCode);
        onBanner({
          type: "success",
          message: res.message ?? "New Join Code activated.",
        });
        router.refresh();
      }
    } catch {
      onBanner({
        type: "error",
        message: "Network error while rotating Join Code.",
      });
    } finally {
      setIsRotating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Card 1: Shareable Join Code & Direct URL */}
      <section className="glass-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-cyan-500/15 blur-2xl"
        />

        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.22)]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white">
                Institute Join Code &amp; Invite Link
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Share this code or direct URL so students join{" "}
                {data.institute.name} in one click
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isRotating}
            onClick={handleRotateCode}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-amber-400/35 bg-amber-500/12 px-3.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/22 disabled:opacity-60 sm:self-center cursor-pointer"
          >
            {isRotating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>{isRotating ? "Rotating..." : "Rotate Code"}</span>
          </button>
        </div>

        <div className="divide-y divide-white/[0.08]">
          {/* Active Join Code Row */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-white">
                Active Institute Join Code
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Students can also connect from their profile using this short code
              </p>
            </div>

            <div className="flex items-center gap-2 self-stretch sm:self-auto">
              <div className="flex h-10 flex-1 items-center rounded-xl border border-cyan-400/30 bg-white/[0.04] px-3.5 font-mono text-sm font-bold tracking-widest text-cyan-200 select-all sm:flex-initial">
                {joinCode}
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 text-xs font-semibold text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.2)] transition-colors hover:bg-cyan-500/25 cursor-pointer"
              >
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedCode ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          {/* Full Shareable Link Row */}
          <div className="flex flex-col justify-between gap-3 py-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-white">
                  Direct Student Invite URL
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Best for WhatsApp or Telegram batch onboarding announcements
                </p>
              </div>
              <Link
                href={invitePath}
                target="_blank"
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-cyan-300 hover:text-white"
              >
                <span>Preview</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="flex h-10 flex-1 items-center gap-2 overflow-hidden rounded-2xl border border-white/[0.1] bg-[#090e1c] px-3.5">
                <Link2 className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                <span className="truncate font-mono text-xs text-slate-200 select-all">
                  {fullInviteUrl}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyInviteLink}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.45)] transition-transform active:scale-[0.98] cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-emerald-200" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedLink ? "Copied Link!" : "Copy Invite Link"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Warning Strip */}
        <div className="mt-2 flex items-center gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs text-amber-200/90">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            Rotating generates a fresh Join Code and immediately deactivates your
            previous invite link. Already connected students stay active.
          </span>
        </div>
      </section>

      {/* Card 2: Active Roster & Batches Snapshot */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="border-b border-white/[0.08] pb-4">
          <h3 className="text-sm font-bold tracking-tight text-white">
            Connected Workspace Summary
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Quick links to enroll students or configure recurring batch schedules
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href="/institute/students"
            className="glass-subcard group flex items-center justify-between gap-3 rounded-2xl p-4 transition-colors hover:border-cyan-400/45"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-white tabular-nums">
                  {data.activeStudentsCount}
                </p>
                <p className="text-xs text-slate-400">Active Students</p>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-cyan-300" />
          </Link>

          <Link
            href="/institute/batches"
            className="glass-subcard group flex items-center justify-between gap-3 rounded-2xl p-4 transition-colors hover:border-violet-400/45"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/15 text-violet-300">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-white tabular-nums">
                  {data.batchesCount}
                </p>
                <p className="text-xs text-slate-400">Coaching Batches</p>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-violet-300" />
          </Link>
        </div>
      </section>
    </div>
  );
}
