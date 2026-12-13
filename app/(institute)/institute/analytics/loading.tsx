export default function InstituteAnalyticsLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Batch Intelligence & Analytics"
      className="space-y-6 animate-pulse"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="space-y-2">
          <div className="h-7 w-64 rounded-xl bg-white/[0.1]" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-white/[0.06]" />
        </div>
        <div className="flex gap-2.5">
          <div className="h-9 w-28 rounded-xl bg-white/[0.06]" />
          <div className="h-9 w-36 rounded-xl bg-cyan-500/15" />
        </div>
      </div>

      <div className="flex gap-2 overflow-hidden">
        {[1, 2, 3, 4].map((pill) => (
          <div
            key={pill}
            className="h-9 w-32 shrink-0 rounded-full bg-white/[0.06]"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((kpi) => (
          <div key={kpi} className="glass-card rounded-2xl p-5 space-y-2.5">
            <div className="h-3 w-28 rounded bg-white/[0.08]" />
            <div className="h-7 w-20 rounded-lg bg-white/[0.1]" />
            <div className="h-3 w-36 rounded bg-white/[0.05]" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-card h-80 rounded-3xl lg:col-span-7" />
        <div className="glass-card h-80 rounded-3xl lg:col-span-5" />
      </div>

      <div className="glass-card h-72 rounded-3xl" />
    </div>
  );
}
