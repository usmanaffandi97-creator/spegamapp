export default function PortalLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="h-5 w-48 bg-slate-200 rounded-lg" />
        <div className="h-3 w-72 max-w-full bg-slate-100 rounded-lg" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="h-16 bg-slate-100 rounded-2xl" />
          <div className="h-16 bg-slate-100 rounded-2xl" />
          <div className="h-16 bg-slate-100 rounded-2xl" />
          <div className="h-16 bg-slate-100 rounded-2xl" />
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="h-4 w-40 bg-slate-200 rounded-lg" />
        <div className="h-12 bg-slate-100 rounded-xl" />
        <div className="h-12 bg-slate-100 rounded-xl" />
        <div className="h-12 bg-slate-100 rounded-xl" />
      </div>
    </div>
  );
}
