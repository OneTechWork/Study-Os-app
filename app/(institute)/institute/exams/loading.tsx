export default function InstituteExamsLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Coaching Test Series"
      className="space-y-6 animate-pulse"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-xl bg-white/[0.1]" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-white/[0.06]" />
        </div>
        <div className="h-10 w-40 rounded-2xl bg-violet-500/20" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((kpi) => (
          <div key={kpi} className="glass-card rounded-2xl p-5 space-y-2.5">
            <div className="h-3 w-28 rounded bg-white/[0.08]" />
            <div className="h-7 w-16 rounded-lg bg-white/[0.1]" />
            <div className="h-3 w-32 rounded bg-white/[0.05]" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {[1, 2, 3, 4].map((card) => (
          <div
            key={card}
            className="glass-card rounded-3xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="h-5 w-44 rounded-lg bg-white/[0.1]" />
                <div className="h-3.5 w-32 rounded bg-white/[0.06]" />
              </div>
              <div className="h-6 w-20 rounded-full bg-amber-500/15" />
            </div>
            <div className="h-3 rounded-full bg-white/[0.06]" />
            <div className="grid grid-cols-2 gap-2.5">
              <div className="h-12 rounded-xl bg-white/[0.04]" />
              <div className="h-12 rounded-xl bg-white/[0.04]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
