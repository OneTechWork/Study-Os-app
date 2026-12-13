export default function InstituteStudentsLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Student Directory"
      className="space-y-6 animate-pulse"
    >
      {/* Top Header + Connect Student Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-xl bg-white/[0.1]" />
          <div className="h-4 w-72 max-w-full rounded-lg bg-white/[0.06]" />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="h-10 w-36 rounded-2xl bg-cyan-500/15" />
          <div className="h-10 w-28 rounded-2xl bg-white/[0.06]" />
          <div className="h-10 w-36 rounded-2xl bg-violet-500/20" />
        </div>
      </div>

      {/* 4 Compact KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((card) => (
          <div key={card} className="glass-card rounded-2xl p-5 space-y-2.5">
            <div className="h-3 w-24 rounded bg-white/[0.08]" />
            <div className="h-7 w-16 rounded-lg bg-white/[0.1]" />
            <div className="h-3 w-28 rounded bg-white/[0.05]" />
          </div>
        ))}
      </div>

      {/* Directory List */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center">
          <div className="flex gap-2">
            {[1, 2, 3].map((pill) => (
              <div key={pill} className="h-8 w-24 rounded-full bg-white/[0.06]" />
            ))}
          </div>
          <div className="h-9 w-64 max-w-full rounded-xl bg-white/[0.05]" />
        </div>

        <div className="space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="glass-subcard h-20 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
