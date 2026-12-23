export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
      <div className="mb-5 flex items-center justify-between"><div className="h-10 w-10 rounded-xl bg-slate-100" /><div className="h-5 w-20 rounded-full bg-slate-100" /></div>
      <div className="mb-2 h-5 w-3/4 rounded bg-slate-100" />
      <div className="mb-6 h-4 w-1/2 rounded bg-slate-100" />
      <div className="h-10 rounded-xl bg-slate-100" />
    </div>
  )
}
