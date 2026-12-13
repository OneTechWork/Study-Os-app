export default function InstituteStudentReportLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Student Intelligence Dossier"
      className="space-y-6 animate-pulse"
    >
      {/* Top Action Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="h-8 w-36 rounded-xl bg-white/[0.06]" />
        <div className="flex flex-wrap gap-2">
          <div className="h-9 w-44 rounded-2xl bg-emerald-500/15" />
          <div className="h-9 w-28 rounded-2xl bg-white/[0.06]" />
          <div className="h-9 w-40 rounded-2xl bg-violet-500/20" />
          <div className="h-9 w-36 rounded-2xl bg-cyan-500/15" />
        </div>
      </div>

      {/* Hero Card + Momentum Gauge */}
      <div className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-6 xl:flex-row xl:items-center">
          <div className="flex items-start gap-4">
            <div className="h-16 w-16 shrink-0 rounded-2xl bg-violet-500/20" />
            <div className="space-y-2.5">
              <div className="h-7 w-52 rounded-xl bg-white/[0.1]" />
              <div className="h-4 w-64 rounded-lg bg-white/[0.06]" />
              <div className="flex gap-2">
                <div className="h-6 w-28 rounded-lg bg-white/[0.05]" />
                <div className="h-6 w-28 rounded-lg bg-white/[0.05]" />
              </div>
            </div>
          </div>

          <div className="glass-subcard flex items-center gap-4 self-start rounded-2xl px-4 py-3.5 xl:self-center">
            <div className="h-24 w-24 rounded-full border-8 border-white/[0.08]" />
            <div className="space-y-2">
              <div className="h-3 w-24 rounded bg-white/[0.07]" />
              <div className="h-5 w-28 rounded bg-white/[0.1]" />
              <div className="h-5 w-32 rounded-full bg-cyan-500/15" />
            </div>
          </div>
        </div>
      </div>

      {/* Diagnostic Brief Strip */}
      <div className="glass-subcard rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="h-16 rounded-xl bg-emerald-500/10" />
          <div className="h-16 rounded-xl bg-rose-500/10" />
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((kpi) => (
          <div key={kpi} className="glass-card rounded-2xl p-5 space-y-3">
            <div className="h-3 w-24 rounded bg-white/[0.08]" />
            <div className="h-7 w-20 rounded-lg bg-white/[0.1]" />
            <div className="h-3 w-32 rounded bg-white/[0.05]" />
          </div>
        ))}
      </div>

      {/* Primary 7 + 5 Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-card h-[340px] rounded-3xl p-6 lg:col-span-7">
          <div className="h-5 w-56 rounded-lg bg-white/[0.09]" />
          <div className="mt-6 h-56 rounded-2xl bg-white/[0.03]" />
        </div>
        <div className="glass-card h-[340px] rounded-3xl p-6 lg:col-span-5">
          <div className="h-5 w-44 rounded-lg bg-white/[0.09]" />
          <div className="mx-auto mt-6 h-40 w-40 rounded-full border-[14px] border-white/[0.08]" />
          <div className="mt-4 space-y-2">
            <div className="h-7 rounded-xl bg-white/[0.04]" />
            <div className="h-7 rounded-xl bg-white/[0.04]" />
          </div>
        </div>
      </div>

      {/* Behavioral Row (4 + 4 + 4) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {[1, 2, 3].map((card) => (
          <div key={card} className="glass-card h-[240px] rounded-3xl p-6 lg:col-span-4">
            <div className="h-4 w-36 rounded bg-white/[0.09]" />
            <div className="mt-5 h-32 rounded-2xl bg-white/[0.03]" />
          </div>
        ))}
      </div>
    </div>
  );
}
