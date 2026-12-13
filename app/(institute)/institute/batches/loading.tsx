export default function InstituteBatchesLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Coaching Batches"
      className="space-y-6 animate-pulse"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-7 w-52 rounded-xl bg-white/[0.1]" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-white/[0.06]" />
        </div>
        <div className="h-10 w-36 rounded-2xl bg-violet-500/20" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((card) => (
          <div
            key={card}
            className="glass-card rounded-3xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="h-5 w-36 rounded-lg bg-white/[0.1]" />
                <div className="h-4 w-24 rounded-full bg-cyan-500/15" />
              </div>
              <div className="h-8 w-8 rounded-xl bg-white/[0.06]" />
            </div>
            <div className="h-12 rounded-2xl bg-white/[0.04]" />
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((day) => (
                <div
                  key={day}
                  className="h-6 w-8 rounded-lg bg-white/[0.06]"
                />
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
              <div className="h-4 w-24 rounded bg-white/[0.06]" />
              <div className="h-8 w-28 rounded-xl bg-violet-500/15" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
