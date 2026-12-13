export default function InstituteHomeworkLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Homework Broadcaster"
      className="space-y-6 animate-pulse"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-7 w-60 rounded-xl bg-white/[0.1]" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-white/[0.06]" />
        </div>
        <div className="h-10 w-44 rounded-2xl bg-violet-500/20" />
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

      <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-4">
          {[1, 2, 3].map((tab) => (
            <div key={tab} className="h-8 w-28 rounded-full bg-white/[0.06]" />
          ))}
        </div>
        <div className="space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="glass-subcard h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
