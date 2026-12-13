"use client";

import { useState } from "react";
import {
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Building2,
  Unlink,
} from "lucide-react";
import {
  regenerateStudentSyncKeyAction,
  disconnectInstituteAction,
} from "@/app/actions/student-sync";

interface ConnectedInstitute {
  id: string;
  rollNo: string | null;
  instituteName: string;
  city: string | null;
}

export function StudentSyncKeyCard({
  initialSyncKey,
  connectedInstitutes,
}: {
  initialSyncKey: string | null;
  connectedInstitutes: ConnectedInstitute[];
}) {
  const [syncKey, setSyncKey] = useState(initialSyncKey ?? "SOS-PENDING");
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(syncKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleRegenerate() {
    setRotating(true);
    const res = await regenerateStudentSyncKeyAction();
    setRotating(false);
    if (res.syncKey) setSyncKey(res.syncKey);
  }

  return (
    <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 backdrop-blur-xl space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">
              Student Sync Key
            </h3>
            <p className="text-xs text-slate-400">
              Share this key with your coaching teacher to sync batches,
              homework &amp; test readiness.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex-1 min-w-[200px] rounded-xl bg-[#090E1C] border border-cyan-400/30 px-4 py-2.5 font-mono text-base tracking-wider text-cyan-300 select-all">
          {syncKey}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 px-3.5 py-2.5 text-xs font-medium text-cyan-200 transition"
        >
          {copied ? (
            <Check className="w-4 h-4" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
          {copied ? "Copied" : "Copy Key"}
        </button>
        <button
          type="button"
          onClick={handleRegenerate}
          disabled={rotating}
          title="Generate a new Sync Key"
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2.5 text-xs text-slate-300 transition disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${rotating ? "animate-spin" : ""}`} />
          Rotate
        </button>
      </div>

      <div className="pt-3 border-t border-white/10">
        <p className="text-xs font-medium text-slate-300 mb-2">
          Connected Institutes ({connectedInstitutes.length})
        </p>
        {connectedInstitutes.length === 0 ? (
          <p className="text-xs text-slate-500">
            Not connected to any institute yet. Your personal Study Vault &amp;
            notes always stay private.
          </p>
        ) : (
          <div className="space-y-2">
            {connectedInstitutes.map((inst) => (
              <div
                key={inst.id}
                className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/10 px-3.5 py-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-violet-300" />
                  <div>
                    <p className="font-medium text-white">
                      {inst.instituteName}
                    </p>
                    <p className="text-slate-400">
                      {inst.city ? `${inst.city} • ` : ""}
                      {inst.rollNo
                        ? `Roll No: ${inst.rollNo}`
                        : "Active Member"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => disconnectInstituteAction(inst.id)}
                  className="inline-flex items-center gap-1 text-rose-300 hover:text-rose-200 px-2 py-1 rounded-lg hover:bg-rose-500/10"
                >
                  <Unlink className="w-3.5 h-3.5" /> Disconnect
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
