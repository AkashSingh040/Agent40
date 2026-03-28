/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @next/next/no-img-element */
"use client";

import type { FeedEvent } from "@/app/api/agent/route";
export type { FeedEvent };

export interface LiveShot {
  image: string;
  url:   string;
  label: string;
}

// ── Primitives ─────────────────────────────────────────────────────────────────

function Row({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`animate-log-in flex items-start gap-3 px-4 py-2.5 hover:bg-slate-50 transition-colors ${className}`}>
      {children}
    </div>
  );
}

function Tag({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <span className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded uppercase tracking-wide flex-shrink-0 ${color}`}>
      {children}
    </span>
  );
}

function Divider() {
  return <div className="mx-4 my-1 border-t border-slate-100 animate-log-in" />;
}

// ── Live browser window ────────────────────────────────────────────────────────

const ACTION_ICON: Record<string, string> = {
  navigate: "🌐", click: "🖱️", type: "⌨️", press: "↵", scroll: "↕️", wait: "⏳", done: "✅", failed: "❌",
};

export function LiveBrowser({
  shot, loading, lastAction,
}: {
  shot: LiveShot | null;
  loading: boolean;
  lastAction?: { actionType: string; description: string } | null;
}) {
  let host = "";
  try { host = new URL(shot?.url ?? "").hostname; } catch { /* keep */ }

  return (
    <div
      className="mx-4 mt-4 mb-3 rounded-2xl overflow-hidden transition-all duration-300"
      style={loading
        ? { boxShadow: "0 0 0 2px rgba(139,92,246,0.35), 0 12px 32px rgba(139,92,246,0.12)" }
        : { boxShadow: "0 4px 20px rgba(0,0,0,0.08)" }
      }
    >
      {/* Chrome bar */}
      <div className="bg-[#1a1b2e] px-3 py-2.5 flex items-center gap-2.5">
        {/* Traffic lights */}
        <div className="flex gap-1.5 flex-shrink-0">
          <span className="w-3 h-3 rounded-full bg-red-500" />
          <span className="w-3 h-3 rounded-full bg-amber-400" />
          <span className="w-3 h-3 rounded-full bg-emerald-500" />
        </div>

        {/* Nav buttons */}
        <div className="flex gap-1 flex-shrink-0">
          <button className="w-5 h-5 rounded flex items-center justify-center text-slate-500 hover:text-slate-400 text-xs">‹</button>
          <button className="w-5 h-5 rounded flex items-center justify-center text-slate-500 hover:text-slate-400 text-xs">›</button>
        </div>

        {/* URL bar */}
        <div className="flex-1 bg-[#252640] rounded-lg px-3 py-1.5 flex items-center gap-2 min-w-0">
          {loading ? (
            <span className="w-3 h-3 rounded-full border-2 border-slate-600 border-t-violet-400 animate-spin flex-shrink-0" />
          ) : (
            <svg className="w-3 h-3 text-emerald-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          )}
          <span className="text-[11px] font-mono text-slate-300 truncate">
            {host ? `https://${host}` : loading ? "launching browser…" : "—"}
          </span>
        </div>

        {/* Recording dot */}
        {loading && (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-[10px] font-bold text-red-400 tracking-wide">REC</span>
          </div>
        )}
      </div>

      {/* Loading bar */}
      {loading && (
        <div className="h-0.5 bg-[#252640] overflow-hidden">
          <div className="h-full bg-gradient-to-r from-violet-500 via-indigo-400 to-violet-500 animate-progress" />
        </div>
      )}

      {/* Viewport */}
      <div className="relative bg-white" style={{ minHeight: 260 }}>
        {shot ? (
          <>
            <img
              key={shot.image.slice(-20)}
              src={`data:image/jpeg;base64,${shot.image}`}
              alt="browser"
              className="w-full block animate-fade-up"
              style={{ maxHeight: 520, objectFit: "cover", objectPosition: "top" }}
            />

            {/* Current action overlay */}
            {loading && lastAction && (
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-4 py-3 flex items-end gap-2">
                <span className="text-base leading-none">{ACTION_ICON[lastAction.actionType] ?? "⚡"}</span>
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-white/50 block">{lastAction.actionType}</span>
                  <span className="text-xs text-white font-medium truncate block">{lastAction.description}</span>
                </div>
                <span className="flex gap-0.5 flex-shrink-0 pb-0.5">
                  {[0,1,2].map(i => (
                    <span key={i} className="w-1 h-1 rounded-full bg-white/60 animate-bounce"
                      style={{ animationDelay: `${i * 0.12}s` }} />
                  ))}
                </span>
              </div>
            )}

            {/* LIVE badge top-right */}
            {loading && (
              <div className="absolute top-2 right-2 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm px-2 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                <span className="text-[10px] font-bold text-white tracking-widest">LIVE</span>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-slate-400">
            <div className="relative">
              <span className="text-5xl">🖥️</span>
              {loading && (
                <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white border-t-violet-500 animate-spin bg-white" />
              )}
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-slate-500">{loading ? "Starting browser…" : "No session"}</p>
              {loading && <p className="text-[11px] text-slate-400 mt-1 animate-pulse">Launching Chromium · connecting to agent</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Event renderers ────────────────────────────────────────────────────────────

function ThinkingRow({ e }: { e: Extract<FeedEvent, { kind: "thinking" }> }) {
  return (
    <Row>
      <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-violet-500 flex-shrink-0 animate-pulse" />
      <span className="text-xs text-violet-700 font-medium">{e.text}</span>
    </Row>
  );
}

function ClassifiedRow({ e }: { e: Extract<FeedEvent, { kind: "classified" }> }) {
  const meta: Record<string, { label: string; cls: string }> = {
    hackernews:    { label: "Hacker News",    cls: "bg-orange-50 text-orange-700 border border-orange-200" },
    google_search: { label: "Google Search",  cls: "bg-sky-50 text-sky-700 border border-sky-200" },
    random_user:   { label: "Random User",    cls: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
    browse_url:    { label: "Browse URL",     cls: "bg-indigo-50 text-indigo-700 border border-indigo-200" },
    browser_task:  { label: "Browser Agent",  cls: "bg-rose-50 text-rose-700 border border-rose-200" },
  };
  const { label, cls } = meta[e.type] ?? { label: e.type, cls: "bg-slate-100 text-slate-700" };
  return (
    <Row>
      <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-slate-600">Task classified as</span>
        <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${cls}`}>{label}</span>
      </div>
    </Row>
  );
}

function NavigateRow({ e }: { e: Extract<FeedEvent, { kind: "navigate" }> }) {
  let host = e.url;
  try { host = new URL(e.url).hostname.replace("www.", ""); } catch { /* keep */ }

  return (
    <div className="animate-log-in mx-4 my-2 rounded-xl border border-slate-200 overflow-hidden bg-white shadow-sm">
      <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center gap-2.5">
        <div className="flex gap-1.5 flex-shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
          <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
          <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
        </div>
        <div className="flex-1 bg-white border border-slate-200 rounded-md px-2.5 py-1 flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full border border-slate-400 border-t-sky-500 animate-spin flex-shrink-0" />
          <span className="text-[11px] font-mono text-slate-500 truncate">{e.url}</span>
        </div>
      </div>
      <div className="px-4 py-2.5 flex items-center gap-2.5">
        <img src={e.favicon} alt="" className="w-4 h-4 rounded flex-shrink-0"
          onError={(ev) => { (ev.target as HTMLImageElement).style.display = "none"; }} />
        <div>
          <p className="text-xs font-semibold text-slate-800">{e.label}</p>
          <p className="text-[10px] text-slate-400 font-mono">{host}</p>
        </div>
      </div>
    </div>
  );
}

function RequestRow({ e }: { e: Extract<FeedEvent, { kind: "request" }> }) {
  const mc: Record<string, string> = { GET: "bg-emerald-100 text-emerald-700", POST: "bg-sky-100 text-sky-700" };
  return (
    <Row>
      <Tag color={mc[e.method] ?? "bg-slate-100 text-slate-600"}>{e.method}</Tag>
      <span className="text-xs text-slate-600 font-mono break-all">{e.path}</span>
      {e.body && <span className="text-[11px] text-slate-400 truncate">· {e.body}</span>}
    </Row>
  );
}

function ResponseRow({ e }: { e: Extract<FeedEvent, { kind: "response" }> }) {
  return (
    <Row>
      <Tag color="bg-emerald-100 text-emerald-700">{e.status}</Tag>
      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
        <span className="font-mono">{e.ms}ms</span>
        {e.count !== undefined && <span className="text-sky-600 font-medium">{e.count} items</span>}
      </div>
    </Row>
  );
}

function ExtractRow({ e }: { e: Extract<FeedEvent, { kind: "extract" }> }) {
  return (
    <Row>
      <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />
      <span className="text-xs text-amber-700 font-medium">{e.text}</span>
    </Row>
  );
}

function HnItemRow({ e }: { e: Extract<FeedEvent, { kind: "hn_item" }> }) {
  return (
    <div className="animate-log-in mx-4 my-0.5 flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-50 transition-colors group border border-transparent hover:border-slate-200">
      <span className="text-[11px] font-mono text-slate-300 w-5 text-right flex-shrink-0 mt-0.5 select-none">{e.index}.</span>
      <div className="flex-1 min-w-0">
        <a href={e.url} target="_blank" rel="noopener noreferrer"
          className="text-sm font-medium text-slate-800 group-hover:text-violet-700 transition-colors leading-snug line-clamp-1 block">
          {e.title}
        </a>
        <div className="flex items-center gap-3 mt-1 text-[10px] font-mono text-slate-400">
          <span className="text-orange-500 font-semibold">▲ {e.points.toLocaleString()}</span>
          <span>{e.author}</span>
          <a href={e.hnUrl} target="_blank" rel="noopener noreferrer" className="hover:text-slate-600 transition-colors ml-auto">
            {e.comments} comments ↗
          </a>
        </div>
      </div>
    </div>
  );
}

function UserItemRow({ e }: { e: Extract<FeedEvent, { kind: "user_item" }> }) {
  return (
    <div className="animate-log-in mx-4 my-1.5 flex items-center gap-3 rounded-xl p-3 bg-slate-50 border border-slate-200 hover:border-slate-300 transition-colors">
      {e.avatar ? (
        <img src={e.avatar} alt={e.name} className="w-11 h-11 rounded-full border-2 border-white shadow-sm flex-shrink-0 object-cover" />
      ) : (
        <div className="w-11 h-11 rounded-full bg-slate-200 flex-shrink-0 flex items-center justify-center text-slate-500">◉</div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-slate-900 truncate capitalize">{e.name}</p>
          <span className="text-[10px] font-medium text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded-full capitalize flex-shrink-0">{e.gender}</span>
        </div>
        <p className="text-[11px] text-sky-600 hover:text-sky-800 transition-colors truncate mt-0.5 font-mono">{e.email}</p>
        {e.location && <p className="text-[10px] text-slate-400 mt-0.5">📍 {e.location}</p>}
      </div>
    </div>
  );
}

function SearchItemRow({ e }: { e: Extract<FeedEvent, { kind: "search_item" }> }) {
  let favicon = "";
  try { favicon = `https://www.google.com/s2/favicons?domain=${new URL(e.url).hostname}&sz=16`; } catch { /* skip */ }

  return (
    <a href={e.url} target="_blank" rel="noopener noreferrer"
      className="animate-log-in mx-4 my-0.5 flex items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-slate-50 hover:border-slate-200 border border-transparent transition-all group block">
      <span className="text-[11px] font-mono text-slate-300 w-5 text-right flex-shrink-0 mt-1 select-none">{e.index}.</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          {favicon && <img src={favicon} alt="" className="w-3.5 h-3.5 flex-shrink-0" />}
          <span className="text-[10px] font-mono text-emerald-600 truncate">{e.displayUrl}</span>
        </div>
        <p className="text-sm font-medium text-sky-700 group-hover:text-sky-800 transition-colors leading-snug line-clamp-1">{e.title}</p>
        {e.description && <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">{e.description}</p>}
      </div>
    </a>
  );
}

function AgentActionRow({ e }: { e: Extract<FeedEvent, { kind: "agent_action" }> }) {
  const cfg: Record<string, { icon: string; cls: string }> = {
    navigate: { icon: "🌐", cls: "bg-sky-100 text-sky-700" },
    click:    { icon: "🖱",  cls: "bg-amber-100 text-amber-700" },
    type:     { icon: "⌨",  cls: "bg-violet-100 text-violet-700" },
    press:    { icon: "↵",  cls: "bg-violet-100 text-violet-700" },
    scroll:   { icon: "↕",  cls: "bg-slate-100 text-slate-600" },
    wait:     { icon: "⏳", cls: "bg-slate-100 text-slate-500" },
    done:     { icon: "✅", cls: "bg-emerald-100 text-emerald-700" },
    failed:   { icon: "❌", cls: "bg-red-100 text-red-600" },
  };
  const { icon, cls } = cfg[e.actionType] ?? { icon: "⚡", cls: "bg-slate-100 text-slate-600" };
  return (
    <Row>
      <span className="text-base flex-shrink-0">{icon}</span>
      <Tag color={cls}>{e.actionType}</Tag>
      <span className="text-xs text-slate-600">{e.description}</span>
    </Row>
  );
}

function AgentThoughtRow({ e }: { e: Extract<FeedEvent, { kind: "agent_thought" }> }) {
  return (
    <Row className="opacity-70">
      <span className="text-slate-400 text-xs flex-shrink-0">💭</span>
      <span className="text-xs text-slate-400 italic">{e.text}</span>
    </Row>
  );
}

function BrowsePageRow({ e }: { e: Extract<FeedEvent, { kind: "browse_page" }> }) {
  const favicon = `https://www.google.com/s2/favicons?domain=${e.hostname}&sz=16`;
  return (
    <div className="animate-log-in mx-4 my-3 space-y-3">
      <div className="rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center gap-2.5">
          <img src={favicon} alt="" className="w-4 h-4 rounded flex-shrink-0"
            onError={(ev) => { (ev.target as HTMLImageElement).style.display = "none"; }} />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-800 truncate">{e.title}</p>
            <a href={e.url} target="_blank" rel="noopener noreferrer"
              className="text-[10px] font-mono text-emerald-600 hover:text-emerald-700 truncate block transition-colors">{e.url}</a>
          </div>
          <a href={e.url} target="_blank" rel="noopener noreferrer"
            className="text-[11px] font-medium text-slate-500 hover:text-slate-700 border border-slate-200 bg-white px-2.5 py-1 rounded-lg hover:border-slate-300 transition-colors flex-shrink-0">
            Open ↗
          </a>
        </div>
        {e.description && (
          <div className="px-4 py-3 bg-white">
            <p className="text-xs text-slate-600 leading-relaxed">{e.description}</p>
          </div>
        )}
      </div>

      {e.sections.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">Content · {e.sections.length} sections</p>
          {e.sections.map((s, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              {s.heading && <p className="text-[11px] font-semibold text-violet-700 mb-1">{s.heading}</p>}
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{s.content}</p>
            </div>
          ))}
        </div>
      )}

      {e.links.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">Links · {e.links.length}</p>
          <div className="flex flex-wrap gap-1.5">
            {e.links.map((l, i) => (
              <a key={i} href={l.url} target="_blank" rel="noopener noreferrer"
                className="text-[11px] text-sky-700 hover:text-sky-800 border border-sky-200 bg-sky-50 px-2.5 py-1 rounded-lg truncate max-w-[220px] hover:border-sky-300 transition-colors">
                {l.text}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CompleteRow({ e }: { e: Extract<FeedEvent, { kind: "complete" }> }) {
  return (
    <div className="animate-log-in mx-4 my-3">
      <div className="flex items-center gap-2.5 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
        <span className="text-emerald-600 text-base">✓</span>
        <span className="text-sm font-semibold text-emerald-700">
          Done · {e.count} {e.count === 1 ? "result" : "results"} extracted
        </span>
      </div>
    </div>
  );
}

function ErrorRow({ e }: { e: Extract<FeedEvent, { kind: "error" }> }) {
  return (
    <div className="animate-log-in mx-4 my-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-start gap-2.5">
      <span className="text-red-500 text-sm flex-shrink-0">✗</span>
      <span className="text-xs text-red-700 break-all">{e.message}</span>
    </div>
  );
}

function BlinkingCursor() {
  return (
    <div className="flex items-center gap-2 px-4 py-3">
      <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse flex-shrink-0" />
      <span className="text-xs text-violet-500 animate-pulse">agent working…</span>
    </div>
  );
}

// ── Public component ───────────────────────────────────────────────────────────

interface AgentFeedProps {
  events:   FeedEvent[];
  loading:  boolean;
  liveShot: LiveShot | null;
}

export function AgentFeed({ events, loading, liveShot }: AgentFeedProps) {
  const hasBrowserTask = liveShot !== null ||
    events.some((e) => e.kind === "agent_action" || e.kind === "agent_thought");

  // Last agent action for overlay inside LiveBrowser
  const lastAction = hasBrowserTask
    ? (events.filter((e) => e.kind === "agent_action").slice(-1)[0] as Extract<FeedEvent, { kind: "agent_action" }> | undefined) ?? null
    : null;

  if (events.length === 0 && !loading && !liveShot) return null;

  return (
    <div className="pb-4">
      {hasBrowserTask && (
        <LiveBrowser shot={liveShot} loading={loading} lastAction={lastAction} />
      )}

      <div className="py-1">
        {events.map((e, i) => {
          const key = i;

          // Always skip these raw kinds
          if (e.kind === "screenshot" || e.kind === "done") return null;

          // In browser mode — hide all internal text rows; only show classified / complete / error
          if (hasBrowserTask) {
            if (e.kind === "thinking")      return null;
            if (e.kind === "navigate")      return null;
            if (e.kind === "request")       return null;
            if (e.kind === "response")      return null;
            if (e.kind === "extract")       return null;
            if (e.kind === "agent_action")  return null;
            if (e.kind === "agent_thought") return null;
          }

          if (e.kind === "thinking")      return <ThinkingRow     key={key} e={e} />;
          if (e.kind === "classified")    return <><ClassifiedRow key={key} e={e} /><Divider key={`d${key}`} /></>;
          if (e.kind === "navigate")      return <NavigateRow     key={key} e={e} />;
          if (e.kind === "request")       return <RequestRow      key={key} e={e} />;
          if (e.kind === "response")      return <ResponseRow     key={key} e={e} />;
          if (e.kind === "extract")       return <><ExtractRow    key={key} e={e} /><Divider key={`d${key}`} /></>;
          if (e.kind === "hn_item")       return <HnItemRow       key={key} e={e} />;
          if (e.kind === "user_item")     return <UserItemRow     key={key} e={e} />;
          if (e.kind === "search_item")   return <SearchItemRow   key={key} e={e} />;
          if (e.kind === "agent_action")  return <AgentActionRow  key={key} e={e} />;
          if (e.kind === "agent_thought") return <AgentThoughtRow key={key} e={e} />;
          if (e.kind === "browse_page")   return <BrowsePageRow   key={key} e={e} />;
          if (e.kind === "complete")      return <CompleteRow     key={key} e={e} />;
          if (e.kind === "error")         return <ErrorRow        key={key} e={e} />;
          return null;
        })}
        {loading && !hasBrowserTask && <BlinkingCursor />}
      </div>
    </div>
  );
}
