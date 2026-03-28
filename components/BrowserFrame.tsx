"use client";

export interface LiveSource {
  type: string;
  url: string;
  title: string;
  favicon: string;
}

interface BrowserFrameProps {
  source: LiveSource | null;
  /** true = fetch in progress, false = fetch complete (still showing frame) */
  loading: boolean;
  task: string;
}

function ShimmerRow({ width }: { width: string }) {
  return (
    <div
      className="h-2.5 rounded-full bg-slate-800 animate-pulse"
      style={{ width }}
    />
  );
}

function ShimmerBlock() {
  return (
    <div className="space-y-2.5">
      <ShimmerRow width="80%" />
      <ShimmerRow width="60%" />
      <ShimmerRow width="90%" />
    </div>
  );
}

export function BrowserFrame({ source, loading, task }: BrowserFrameProps) {
  const displayUrl = source?.url ?? "about:blank";
  const isConnecting = !source && loading;

  return (
    <div className="rounded-xl overflow-hidden border border-slate-700/80 shadow-2xl shadow-black/60 animate-fade-up">

      {/* ── Browser chrome ───────────────────────────────────────────────── */}
      <div className="bg-[#161622] border-b border-slate-700/60 px-3 py-2.5 flex items-center gap-3">

        {/* Traffic lights */}
        <div className="flex gap-1.5 flex-shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/60" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/60" />
        </div>

        {/* URL bar */}
        <div className="flex-1 bg-[#0d0d14] border border-slate-700/50 rounded-md px-3 py-1.5 flex items-center gap-2 min-w-0">
          {/* Lock / loading indicator */}
          {isConnecting ? (
            <span className="w-3 h-3 rounded-full border border-slate-600 border-t-violet-400 animate-spin flex-shrink-0" />
          ) : loading ? (
            <span className="w-3 h-3 rounded-full border border-slate-600 border-t-sky-400 animate-spin flex-shrink-0" />
          ) : (
            <svg className="w-3 h-3 text-emerald-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          )}

          <span className={`text-[11px] font-mono truncate ${
            isConnecting ? "text-slate-600 animate-pulse" : "text-slate-400"
          }`}>
            {isConnecting ? "connecting..." : displayUrl}
          </span>

          {/* Page loading bar at far right */}
          {loading && source && (
            <span className="ml-auto w-3.5 h-3.5 rounded-full border-2 border-slate-700 border-t-violet-500 animate-spin flex-shrink-0" />
          )}
        </div>
      </div>

      {/* ── Progress bar ─────────────────────────────────────────────────── */}
      {loading && (
        <div className="h-0.5 bg-slate-800 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-violet-600 via-sky-500 to-violet-600 animate-[progress_1.6s_ease-in-out_infinite] w-1/3" />
        </div>
      )}

      {/* ── Viewport ─────────────────────────────────────────────────────── */}
      <div className="bg-[#0a0a0f] p-5 min-h-[180px] flex flex-col gap-4">

        {/* Source header */}
        {source ? (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={source.favicon}
              alt=""
              className="w-5 h-5 rounded flex-shrink-0"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-200 truncate">{source.title}</p>
              <p className="text-[11px] font-mono text-slate-600 truncate">{source.url}</p>
            </div>
            {loading && (
              <span className="ml-auto text-[10px] font-mono text-violet-400 animate-pulse flex-shrink-0">
                fetching...
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="w-5 h-5 rounded bg-slate-800 animate-pulse flex-shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-2.5 rounded-full bg-slate-800 animate-pulse w-40" />
              <div className="h-2 rounded-full bg-slate-800/60 animate-pulse w-64" />
            </div>
          </div>
        )}

        <div className="border-t border-slate-800/60" />

        {/* Query row */}
        <div className="flex items-start gap-2">
          <span className="text-[11px] font-mono text-slate-600 flex-shrink-0 mt-0.5">query</span>
          <span className="text-xs font-mono text-sky-400 break-all">{task}</span>
        </div>

        {/* Shimmer content skeleton */}
        {loading && (
          <div className="space-y-4 mt-1">
            <ShimmerBlock />
            <ShimmerBlock />
            <ShimmerBlock />
          </div>
        )}

        {/* Done state */}
        {!loading && source && (
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            Response received · rendering results below
          </div>
        )}
      </div>
    </div>
  );
}
