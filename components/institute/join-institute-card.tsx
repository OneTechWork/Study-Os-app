"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  Loader2,
  LogIn,
  MapPin,
  ShieldAlert,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { joinInstituteByCodeAction } from "@/lib/actions/institute-join";

export interface PublicInstituteInfo {
  id: string;
  name: string;
  joinCode: string;
  coachingType: string;
  city: string | null;
  subjects: string[];
}

export interface PublicBatchOption {
  id: string;
  name: string;
  subjectName: string;
  startTime: string;
  endTime: string;
}

export interface JoinInstituteCardProps {
  institute: PublicInstituteInfo | null;
  batches: PublicBatchOption[];
  isAuthenticated: boolean;
  isAlreadyConnected: boolean;
  isRemoved?: boolean;
  studentName?: string | null;
}

export function JoinInstituteCard({
  institute,
  batches,
  isAuthenticated,
  isAlreadyConnected,
  isRemoved = false,
  studentName,
}: JoinInstituteCardProps) {
  const router = useRouter();
  const [selectedBatchId, setSelectedBatchId] = React.useState(
    batches[0]?.id ?? "",
  );
  const [rollNo, setRollNo] = React.useState("");
  const [isConnecting, setIsConnecting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [connectedSuccess, setConnectedSuccess] = React.useState(false);

  if (!institute) {
    return (
      <div className="relative w-full max-w-md rounded-[28px] bg-gradient-to-b from-rose-400/45 via-purple-500/20 to-white/10 p-[1.5px] shadow-[0_28px_70px_-15px_rgba(0,0,0,0.85)]">
        <div className="glass-card rounded-[26.5px] bg-[#0a0e1d]/90 p-7 text-center backdrop-blur-2xl sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/35 bg-rose-500/15 text-rose-300">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-white">
            Invalid or Expired Invite Link
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            We couldn&apos;t find an active coaching institute matching this
            invite code. Ask your teacher to double-check their StudyOS Join
            Code.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.5)] hover:opacity-95"
          >
            <span>Back to Sign In</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  const encodedRedirect = encodeURIComponent(`/join/${institute.joinCode}`);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isConnecting || connectedSuccess) return;

    setError(null);
    setIsConnecting(true);
    try {
      const res = await joinInstituteByCodeAction({
        joinCode: institute.joinCode,
        batchId: selectedBatchId || null,
        rollNo,
      });

      if (!res.success) {
        setError(res.error ?? "Unable to connect right now.");
      } else {
        setConnectedSuccess(true);
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setError("Network error while connecting. Please try again.");
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div className="relative w-full max-w-lg rounded-[28px] bg-gradient-to-b from-violet-400/55 via-purple-500/25 to-cyan-400/30 p-[1.5px] shadow-[0_28px_70px_-15px_rgba(0,0,0,0.85),0_0_50px_-12px_rgba(139,92,246,0.42)]">
      <div className="glass-card relative overflow-hidden rounded-[26.5px] bg-[#0a0e1d]/92 p-6 backdrop-blur-2xl sm:p-8">
        {/* Top Highlight Hairline */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-300 to-transparent opacity-80"
        />

        {/* Brand & Invite Pill */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-violet-300/40 bg-gradient-to-br from-violet-600/40 to-indigo-600/35 shadow-[0_0_18px_rgba(139,92,246,0.45)]">
              <Image
                src="/icons/icon-96.png"
                alt="StudyOS"
                width={40}
                height={40}
                priority
                unoptimized
                className="h-full w-full scale-[1.22] object-cover"
              />
            </div>
            <div>
              <span className="text-xs font-bold tracking-tight text-white">
                Study<span className="text-violet-300">OS</span>
              </span>
              <p className="text-[10px] text-slate-400">Institute Sync Link</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/12 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200">
            {institute.joinCode}
          </span>
        </div>

        {/* Institute Hero Details */}
        <div className="mt-6 border-b border-white/[0.08] pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
              <Building2 className="h-3 w-3" />
              {institute.coachingType}
            </span>
            {institute.city && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-slate-300">
                <MapPin className="h-3 w-3 text-cyan-300" />
                {institute.city}
              </span>
            )}
          </div>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
            {institute.name}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Connect your StudyOS workspace to sync coaching class schedules,
            daily homework routines, and chapter readiness test alerts.
          </p>

          {institute.subjects.length > 0 && (
            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {institute.subjects.map((subject) => (
                <span
                  key={subject}
                  className="rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200"
                >
                  {subject}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Dynamic Auth / Connection Action Panel */}
        {!isAuthenticated ? (
          <div className="mt-5 space-y-3">
            <p className="text-xs text-slate-300">
              Sign in with your student account or create a free StudyOS account
              to join{" "}
              <span className="font-semibold text-white">{institute.name}</span>
              .
            </p>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Link
                href={`/login?redirectTo=${encodedRedirect}`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-4 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] hover:opacity-95"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In to Join</span>
              </Link>

              <Link
                href={`/register?role=student&redirectTo=${encodedRedirect}`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-cyan-400/40 bg-cyan-500/15 px-4 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25"
              >
                <UserPlus className="h-4 w-4" />
                <span>Create Student Account</span>
              </Link>
            </div>
          </div>
        ) : isRemoved ? (
          <div className="mt-5 space-y-4">
            <div className="glass-subcard rounded-2xl border border-rose-400/35 bg-rose-500/10 p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
                <div>
                  <p className="text-sm font-bold text-white">
                    Access Removed by Institute
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-rose-100/80">
                    {studentName ? `${studentName}, you ` : "You "}
                    were removed from {institute.name}. Ask your coaching teacher
                    to reconnect your StudyOS Sync Key if this was a mistake.
                  </p>
                </div>
              </div>
            </div>

            <Link
              href="/dashboard"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-5 text-xs font-semibold text-white hover:bg-white/[0.1]"
            >
              <span>Back to Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : isAlreadyConnected || connectedSuccess ? (
          <div className="mt-5 space-y-4">
            <div className="glass-subcard rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                <div>
                  <p className="text-sm font-bold text-white">
                    Already Connected
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-100/80">
                    {studentName ? `${studentName}, your ` : "Your "}
                    StudyOS account is actively synced with {institute.name}.
                  </p>
                </div>
              </div>
            </div>

            <Link
              href="/dashboard"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] hover:opacity-95"
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleConnect} className="mt-5 space-y-4">
            {studentName && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] text-slate-300">
                <Sparkles className="h-3 w-3 text-violet-300" />
                <span>Joining as {studentName}</span>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            {batches.length > 0 && (
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <CalendarRange className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Select Coaching Batch (Optional)</span>
                </label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.12] bg-[#0e1529] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
                >
                  <option value="">Join institute without a batch yet</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.subjectName} ({b.startTime}–{b.endTime})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Coaching Roll Number (Optional)
              </label>
              <input
                type="text"
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                placeholder="e.g. 104"
                maxLength={40}
                className="h-10 w-full rounded-xl border border-white/[0.12] bg-white/[0.04] px-3 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isConnecting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-5 text-xs font-semibold text-white shadow-[0_0_26px_rgba(139,92,246,0.5)] transition-all hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Connecting &amp; Syncing...</span>
                </>
              ) : (
                <>
                  <span>Connect to {institute.name}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
