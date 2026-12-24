/** Crisp shimmer skeleton loaders with zero layout shift. */

export function TripsGridSkeleton() {
  return (
    <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-700 dark:bg-slate-800"
        >
          <div className="skeleton h-36 w-full" />
          <div className="space-y-2.5 p-4">
            <div className="skeleton h-4 w-3/5 rounded-lg" />
            <div className="skeleton h-3 w-2/5 rounded-lg" />
            <div className="skeleton h-5 w-20 rounded-full" />
            <div className="mt-3 flex gap-2">
              <div className="skeleton h-8 flex-1 rounded-xl" />
              <div className="skeleton h-8 w-8 rounded-xl" />
              <div className="skeleton h-8 w-8 rounded-xl" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SpotlightSkeletonGrid() {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3.5" aria-hidden="true">
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="skeleton aspect-[16/10] w-full rounded-2xl"
        />
      ))}
    </div>
  );
}

export function PlannerResultSkeleton() {
  return (
    <div className="mt-4 grid gap-4 sm:mt-5 xl:grid-cols-12" aria-hidden="true">
      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white xl:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="skeleton h-32 w-full" />
        <div className="space-y-2 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="skeleton h-9 w-full rounded-xl" />
          <div className="skeleton h-9 w-full rounded-xl" />
        </div>
        <div className="grid grid-cols-4 gap-2 p-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-10 rounded-lg" />
          ))}
        </div>
        <div className="space-y-2.5 p-4 pt-0">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-14 w-full rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="skeleton h-[400px] rounded-3xl sm:h-[520px] xl:col-span-7 xl:h-[680px]" />
    </div>
  );
}
