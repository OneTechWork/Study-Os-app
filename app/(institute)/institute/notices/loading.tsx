export default function InstituteNoticesLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Notices & Lock-Screen Push Hub"
      className="space-y-6 animate-pulse"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-7 w-64 rounded-xl bg-white/[0.1]" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-white/[0.06]" />
        </div>
        <div className="h-10 w-44 rounded-2xl bg-violet-500/20" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 lg:col-span-7">
          <div className="h-5 w-44 rounded-lg bg-white/[0.1]" />
          {[1, 2, 3].map((card) => (
            <div key={card} className="glass-subcard h-28 rounded-2xl" />
          ))}
        </div>
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4 lg:col-span-5">
          <div className="h-5 w-40 rounded-lg bg-white/[0.1]" />
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="glass-subcard h-16 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
