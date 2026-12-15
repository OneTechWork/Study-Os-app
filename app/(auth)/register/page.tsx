import * as React from "react";
import Link from "next/link";
import { GraduationCap, Building2, ArrowRight, Sparkles } from "lucide-react";
import { SlidingAuthCard } from "@/components/auth/sliding-auth-card";

function AuthGlassSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading StudyOS"
      className="mx-auto w-full max-w-[390px] rounded-[28px] bg-gradient-to-b from-violet-400/40 via-purple-500/20 to-white/10 p-[1.5px] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_42px_-10px_rgba(139,92,246,0.35)] md:max-w-[780px] md:rounded-[24px]"
    >
      <div className="flex h-[430px] w-full items-center justify-center rounded-[26.5px] bg-[#0a0e1d]/90 backdrop-blur-2xl md:h-[520px] md:rounded-[22.5px]">
        <div className="relative flex h-11 w-11 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/20" />
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-violet-400/25 border-t-violet-400" />
        </div>
      </div>
    </div>
  );
}

async function RegisterContent({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const params = await searchParams;

  if (params?.role === "student") {
    return <SlidingAuthCard initialMode="register" />;
  }

  return (
    <div className="min-h-screen bg-[#0D1324] text-white flex items-center justify-center p-4 relative overflow-hidden">
      <div className="w-full max-w-3xl relative z-10">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-medium mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            StudyOS Ecosystem
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Choose Your StudyOS Account
          </h1>
          <p className="text-slate-400 mt-2 text-sm sm:text-base">
            Create a personal Student workspace or set up a connected Coaching
            &amp; Institute Command Center.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Student Card */}
          <Link
            href="/register?role=student"
            className="group rounded-2xl bg-white/[0.04] border border-white/10 hover:border-cyan-400/50 p-7 backdrop-blur-xl transition-all hover:-translate-y-1 flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 mb-5">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-semibold">Student Account</h2>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                Track daily self-study hours, Strict Lockdown focus sessions,
                auto-resetting homework, exam readiness, and connect with your
                coaching via Sync Key.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-cyan-300 group-hover:gap-3 transition-all">
              Register as Student <ArrowRight className="w-4 h-4" />
            </div>
          </Link>

          {/* Institute / Teacher Card */}
          <Link
            href="/register/institute"
            className="group rounded-2xl bg-white/[0.04] border border-white/10 hover:border-violet-400/50 p-7 backdrop-blur-xl transition-all hover:-translate-y-1 flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300 mb-5">
                <Building2 className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-semibold">
                Teacher / Institute Account
              </h2>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                Connect students via Sync Key, manage multi-day coaching
                batches, assign homework &amp; tests with lock-screen push
                alerts, and monitor live student analytics.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-violet-300 group-hover:gap-3 transition-all">
              Register Your Institute <ArrowRight className="w-4 h-4" />
            </div>
          </Link>
        </div>

        <p className="text-center text-sm text-slate-400 mt-8">
          Already have a Student or Institute account?{" "}
          <Link
            href="/login"
            className="text-violet-300 hover:underline font-medium"
          >
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}

interface RegisterChooserPageProps {
  searchParams: Promise<{ role?: string }>;
}

export default function RegisterChooserPage({
  searchParams,
}: RegisterChooserPageProps) {
  return (
    <React.Suspense fallback={<AuthGlassSkeleton />}>
      <RegisterContent searchParams={searchParams} />
    </React.Suspense>
  );
}