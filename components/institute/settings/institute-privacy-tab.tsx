"use client";

import * as React from "react";
import { CheckCircle2, Lock, ShieldCheck } from "lucide-react";

export function InstitutePrivacyTab() {
  return (
    <div className="space-y-5">
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="border-b border-white/[0.08] pb-4">
          <h3 className="text-sm font-bold tracking-tight text-white">
            Student Privacy &amp; Data Governance
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Built-in StudyOS trust boundaries protecting every connected
            student
          </p>
        </div>

        <div className="divide-y divide-white/[0.08]">
          {/* Synced Data Scope */}
          <div className="flex items-start gap-3 py-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-emerald-300">
                Synced with Coaching Teachers (Read/Write Telemetry)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Enrolled coaching batch timetables, institute-assigned homework
                &amp; daily routine completion status, coaching test syllabus
                chapter readiness, and aggregated self-study focus hours logged
                on StudyOS.
              </p>
            </div>
          </div>

          {/* Strictly Private Scope */}
          <div className="flex items-start gap-3 py-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/15 text-violet-300 shadow-[0_0_16px_rgba(139,92,246,0.25)]">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-violet-200">
                Strictly Private to Each Student (Never Accessible)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Personal Study Vault files &amp; notes stored locally on the
                student&apos;s device, personal tasks (`broadcast_id IS NULL`),
                and non-institute personal exams are never readable by or
                exposed to coaching accounts.
              </p>
            </div>
          </div>
        </div>

        {/* Live Summary Strip */}
        <div className="mt-2 flex items-center gap-2.5 rounded-2xl border border-violet-400/20 bg-violet-500/[0.06] px-3.5 py-2.5 text-xs text-violet-200/90">
          <ShieldCheck className="h-4 w-4 shrink-0 text-violet-300" />
          <span>
            Telemetry queries are strictly scoped to students with{" "}
            <strong className="text-white">status = &apos;active&apos;</strong>{" "}
            verified under PostgreSQL Row-Level Security.
          </span>
        </div>
      </section>
    </div>
  );
}
