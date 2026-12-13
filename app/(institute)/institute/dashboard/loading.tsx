export default function InstituteDashboardLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Institute Command Center"
      className="relative w-full max-w-full overflow-x-hidden pb-28 lg:pb-8 space-y-5 sm:space-y-6 animate-pulse"
    >
      {/* Section A: Borderless Header + Action Buttons + Batch Scope Strip */}
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="h-4 w-32 rounded bg-cyan-500/15" />
              <div className="h-7 w-28 rounded-full border border-white/[0.08] bg-[#0b1020]/80" />
            </div>
            <div className="h-8 w-64 max-w-full rounded-xl bg-white/[0.09]" />
            <div className="h-4 w-72 max-w-full rounded-lg bg-white/[0.05]" />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
            <div className="h-[42px] rounded-xl border border-white/[0.1] bg-white/[0.05] sm:w-36" />
            <div className="h-[42px] rounded-xl bg-violet-600/35 sm:w-40" />
          </div>
        </div>

        <div className="flex w-full sm:w-fit items-center gap-1.5 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0b1020]/75 p-1.5">
          {[1, 2, 3].map((pill) => (
            <div
              key={pill}
              className="h-[40px] w-28 shrink-0 rounded-xl bg-white/[0.05]"
            />
          ))}
        </div>
      </div>

      {/* Section B: 4-Card KPI Grid (Vertical 3-Tier Stack) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {[1, 2, 3, 4].map((card) => (
          <div
            key={card}
            className="rounded-2xl border border-white/[0.08] bg-[#0b1020]/80 p-4 sm:p-5 shadow-[0_14px_34px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="h-3.5 w-28 rounded bg-white/[0.07]" />
              <div className="h-10 w-10 shrink-0 rounded-full border-4 border-white/[0.08]" />
            </div>
            <div className="mt-3 h-8 w-24 rounded-lg bg-white/[0.1]" />
            <div className="mt-2 h-3.5 w-36 rounded bg-white/[0.05]" />
          </div>
        ))}
      </div>

      {/* Section C: Main Workspace (7 Cols Self-Study Trend + 5 Cols Operations Hub) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="rounded-2xl sm:rounded-3xl border border-white/[0.08] bg-[#0b1020]/80 p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="h-5 w-48 rounded-lg bg-white/[0.09]" />
              <div className="h-3.5 w-36 rounded bg-white/[0.05]" />
            </div>
            <div className="h-9 w-36 rounded-xl bg-white/[0.04]" />
          </div>
          <div className="mt-3 h-9 rounded-xl bg-white/[0.03]" />
          <div className="mt-4 h-[210px] sm:h-[250px] rounded-2xl bg-white/[0.025]" />
        </div>

        <div className="rounded-2xl sm:rounded-3xl border border-white/[0.08] bg-[#0b1020]/80 p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl lg:col-span-5">
          <div className="h-[46px] rounded-xl border border-white/[0.08] bg-white/[0.03]" />
          <div className="mt-4 space-y-2.5">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-16 rounded-2xl border border-white/[0.06] bg-white/[0.025]"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Section D: Secondary Workspace (5 Cols Donut + 7 Cols Homework & Test Pulse) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="rounded-2xl sm:rounded-3xl border border-white/[0.08] bg-[#0b1020]/80 p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="h-5 w-36 rounded-lg bg-white/[0.09]" />
            <div className="h-9 w-44 rounded-xl bg-white/[0.04]" />
          </div>
          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:gap-6">
            <div className="h-[152px] w-[152px] shrink-0 rounded-full border-[15px] border-white/[0.08]" />
            <div className="w-full flex-1 space-y-2">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-9 rounded-xl border border-white/[0.06] bg-white/[0.025]"
                />
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl sm:rounded-3xl border border-white/[0.08] bg-[#0b1020]/80 p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-4">
            <div className="space-y-1.5">
              <div className="h-5 w-44 rounded-lg bg-white/[0.09]" />
              <div className="h-3.5 w-52 rounded bg-white/[0.05]" />
            </div>
            <div className="flex gap-2">
              <div className="h-9 w-24 rounded-xl bg-white/[0.04]" />
              <div className="h-9 w-20 rounded-xl bg-white/[0.04]" />
            </div>
          </div>
          <div className="mt-4 space-y-2.5">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-16 rounded-2xl border border-white/[0.06] bg-white/[0.025]"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
