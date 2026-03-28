"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { AgentFeed, type FeedEvent, type LiveShot } from "@/components/AgentFeed";

type LogType = "info" | "success" | "error" | "thinking";

interface ActivityLog {
  id: number;
  timestamp: string;
  message: string;
  type: LogType;
}

const EXAMPLES = [
  "Top HackerNews posts",
  "Search best laptops 2025",
  "Open youtube.com",
  "Get random user",
];

const LOG_META: Record<LogType, { icon: string; ring: string; bg: string; text: string; line: string }> = {
  thinking: { icon: "◌", ring: "border-violet-300 text-violet-600 bg-violet-50", bg: "bg-violet-50 border-violet-100", text: "text-violet-800", line: "bg-violet-200" },
  info:     { icon: "→", ring: "border-sky-300 text-sky-600 bg-sky-50",           bg: "bg-sky-50 border-sky-100",       text: "text-sky-800",    line: "bg-sky-200"    },
  success:  { icon: "✓", ring: "border-emerald-300 text-emerald-600 bg-emerald-50", bg: "bg-emerald-50 border-emerald-100", text: "text-emerald-800", line: "bg-emerald-200" },
  error:    { icon: "✗", ring: "border-red-300 text-red-600 bg-red-50",            bg: "bg-red-50 border-red-100",       text: "text-red-800",    line: "bg-red-200"    },
};

function ts() {
  return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}

export default function Home() {
  const [task, setTask]               = useState("");
  const [loading, setLoading]         = useState(false);
  const [logs, setLogs]               = useState<ActivityLog[]>([]);
  const [feedEvents, setFeed]         = useState<FeedEvent[]>([]);
  const [hasError, setHasError]       = useState(false);
  const [liveScreenshot, setLiveShot] = useState<LiveShot | null>(null);

  const logIdRef       = useRef(0);
  const activityEndRef = useRef<HTMLDivElement>(null);
  const feedEndRef     = useRef<HTMLDivElement>(null);

  useEffect(() => { activityEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [logs]);
  useEffect(() => { feedEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [feedEvents]);

  const addLog = useCallback((message: string, type: LogType) => {
    logIdRef.current += 1;
    setLogs((p) => [...p, { id: logIdRef.current, timestamp: ts(), message, type }]);
  }, []);

  const pushEvent = useCallback((e: FeedEvent) => {
    setFeed((p) => [...p, e]);
  }, []);

  async function handleRun(override?: string) {
    const input = (override ?? task).trim();
    if (!input || loading) return;
    if (override) setTask(override);

    setLoading(true);
    setLogs([]);
    setFeed([]);
    setHasError(false);
    setLiveShot(null);
    addLog("Classifying task…", "thinking");

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: input }),
      });
      if (!res.body) throw new Error("No response stream.");

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as FeedEvent;

          if (event.kind === "screenshot") {
            setLiveShot({ image: event.image, url: event.url, label: event.label });
            continue;
          }

          pushEvent(event);

          if (event.kind === "classified") {
            const lbl: Record<string, string> = {
              hackernews: "Hacker News", google_search: "Google Search",
              random_user: "Random User", browse_url: "Browse URL",
              browser_task: "Browser Agent",
            };
            addLog(`Tool selected: ${lbl[event.type] ?? event.type}`, "info");
          }
          if (event.kind === "agent_action") addLog(`${event.actionType}: ${event.description}`, "info");
          if (event.kind === "navigate")     addLog(`Navigating: ${event.label}`, "info");
          if (event.kind === "complete")     addLog(`Done · ${event.count} results`, "success");
          if (event.kind === "error")        { addLog(event.message, "error"); setHasError(true); }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      addLog(msg, "error");
      pushEvent({ kind: "error", message: msg });
      setHasError(true);
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setLoading(false); setLogs([]); setFeed([]);
    setHasError(false); setLiveShot(null); setTask("");
  }

  const hasOutput = feedEvents.length > 0 || liveScreenshot !== null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      {/* ── Top nav bar ──────────────────────────────────────────────────── */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between sticky top-0 z-20 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-sm">
            <span className="text-white text-xs font-bold">A</span>
          </div>
          <span className="font-semibold text-slate-900 tracking-tight">Agent40</span>
          <span className="text-slate-300 text-sm">·</span>
          <span className="text-slate-400 text-xs">Autonomous AI Runner</span>
        </div>
        <div className="flex items-center gap-2">
          {loading && (
            <span className="flex items-center gap-1.5 text-xs text-violet-600 font-medium bg-violet-50 px-3 py-1 rounded-full border border-violet-100">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse" />
              Running
            </span>
          )}
          {hasOutput && !loading && (
            <button onClick={handleReset}
              className="text-xs text-slate-500 hover:text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors">
              Clear
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex flex-col max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 gap-5">

        {/* ── Hero + Input ───────────────────────────────────────────────── */}
        <section className="text-center pt-4 pb-2">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-violet-600 via-indigo-500 to-sky-500 bg-clip-text text-transparent mb-1">
            What should the agent do?
          </h1>
          <p className="text-slate-400 text-sm mb-6">Powered by GPT-4o + real browser automation</p>

          {/* Input card */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm max-w-2xl mx-auto overflow-hidden">
            <div className="flex items-start gap-3 p-4">
              <div className="mt-1 w-7 h-7 rounded-lg bg-violet-50 border border-violet-100 flex items-center justify-center flex-shrink-0">
                <span className="text-violet-500 text-xs">⚡</span>
              </div>
              <textarea
                value={task}
                onChange={(e) => setTask(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) handleRun(); }}
                placeholder="e.g. Open youtube.com, search best laptops, get top HackerNews posts…"
                rows={2}
                disabled={loading}
                className="flex-1 text-sm text-slate-800 placeholder-slate-400 resize-none focus:outline-none bg-transparent leading-relaxed disabled:opacity-50"
              />
            </div>

            <div className="px-4 pb-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
              {/* Example chips */}
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLES.map((ex) => (
                  <button key={ex} onClick={() => handleRun(ex)} disabled={loading}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 hover:bg-violet-50 hover:text-violet-700 border border-transparent hover:border-violet-200 transition-all disabled:opacity-40 disabled:cursor-not-allowed font-medium">
                    {ex}
                  </button>
                ))}
              </div>

              <button onClick={() => handleRun()} disabled={!task.trim() || loading}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shadow-sm shadow-violet-200 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0">
                {loading ? (
                  <><span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Running</>
                ) : (
                  <><span>▶</span>Run</>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* ── Two-column output ──────────────────────────────────────────── */}
        {(hasOutput || loading) && (
          <section className="flex flex-col md:flex-row gap-4 flex-1 min-h-0">

            {/* Agent Live Feed */}
            <div className="flex-1 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col min-h-[420px]">
              <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100">
                <div className={`w-2 h-2 rounded-full ${loading ? "bg-violet-500 animate-pulse" : hasError ? "bg-red-500" : hasOutput ? "bg-emerald-500" : "bg-slate-300"}`} />
                <span className="text-sm font-semibold text-slate-800">Agent Live Feed</span>
                {loading && <span className="ml-auto text-[11px] text-violet-500 font-medium animate-pulse">streaming…</span>}
              </div>

              <div className="flex-1 overflow-y-auto scrollbar-thin">
                <AgentFeed events={feedEvents} loading={loading} liveShot={liveScreenshot} />
                <div ref={feedEndRef} />
              </div>
            </div>

            {/* Activity panel */}
            <div className="md:w-64 lg:w-80 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col min-h-[180px]">

              {/* Header */}
              <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 transition-colors ${loading ? "bg-violet-500 animate-pulse" : logs.some(l => l.type === "error") ? "bg-red-500" : logs.some(l => l.type === "success") ? "bg-emerald-500" : logs.length > 0 ? "bg-violet-400" : "bg-slate-300"}`} />
                <span className="text-sm font-semibold text-slate-800">Agent Activity</span>
                {logs.length > 0 && (
                  <span className="ml-auto flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    <span className="w-1 h-1 rounded-full bg-slate-400" />
                    {logs.length} steps
                  </span>
                )}
              </div>

              {/* Timeline body */}
              <div className="flex-1 overflow-y-auto scrollbar-thin py-4 px-4 min-h-0" style={{ maxHeight: 480 }}>
                {logs.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center py-12 text-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-300 text-lg border border-slate-200">
                      ◈
                    </div>
                    <div>
                      <p className="text-slate-400 text-xs font-medium">Waiting for task</p>
                      <p className="text-slate-300 text-[10px] mt-0.5">Steps will appear here</p>
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    {/* Vertical timeline line */}
                    <div className="absolute left-[15px] top-3 bottom-3 w-px bg-slate-100" />

                    <div className="space-y-1">
                      {logs.map((log, idx) => {
                        const m = LOG_META[log.type];
                        const isLast = idx === logs.length - 1 && !loading;
                        return (
                          <div key={log.id} className="flex items-start gap-3 animate-log-in">
                            {/* Icon circle */}
                            <div className={`relative z-10 w-[30px] h-[30px] rounded-full border-2 flex items-center justify-center flex-shrink-0 text-[11px] font-bold transition-all ${m.ring} ${isLast ? "shadow-sm" : ""}`}>
                              {log.type === "thinking" ? (
                                <span className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
                              ) : m.icon}
                            </div>

                            {/* Content card */}
                            <div className={`flex-1 min-w-0 rounded-xl border px-3 py-2 mb-1 ${m.bg} transition-all hover:shadow-sm`}>
                              <p className={`text-xs font-medium leading-snug break-words ${m.text}`}>{log.message}</p>
                              <p className="text-[9px] text-slate-400 mt-1 font-mono">{log.timestamp}</p>
                            </div>
                          </div>
                        );
                      })}

                      {/* Loading step */}
                      {loading && (
                        <div className="flex items-start gap-3 animate-log-in">
                          <div className="relative z-10 w-[30px] h-[30px] rounded-full border-2 border-violet-200 bg-violet-50 flex items-center justify-center flex-shrink-0">
                            <span className="w-3 h-3 rounded-full border-2 border-violet-300 border-t-violet-600 animate-spin" />
                          </div>
                          <div className="flex-1 min-w-0 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 mb-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-violet-600 font-medium animate-pulse">Processing</span>
                              <span className="flex gap-0.5">
                                {[0, 1, 2].map(i => (
                                  <span key={i} className="w-1 h-1 rounded-full bg-violet-400 animate-bounce"
                                    style={{ animationDelay: `${i * 0.15}s` }} />
                                ))}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div ref={activityEndRef} />
              </div>

              {/* Footer summary */}
              {logs.length > 0 && !loading && (
                <div className="border-t border-slate-100 px-5 py-3 flex items-center justify-between bg-slate-50/50">
                  <span className="text-[10px] text-slate-400 font-mono">
                    {logs[logs.length - 1]?.timestamp}
                  </span>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    logs.some(l => l.type === "error") ? "text-red-600 bg-red-50" : "text-emerald-600 bg-emerald-50"
                  }`}>
                    {logs.some(l => l.type === "error") ? "Failed" : "Complete"}
                  </span>
                </div>
              )}

            </div>

          </section>
        )}

        {/* Empty state */}
        {!hasOutput && !loading && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 py-16 text-center">
            <div className="grid grid-cols-3 gap-3 max-w-xs">
              {[
                { icon: "📰", label: "HackerNews" },
                { icon: "🔍", label: "Google Search" },
                { icon: "🌐", label: "Browse Web" },
              ].map((c) => (
                <div key={c.label} className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
                  <div className="text-2xl mb-1">{c.icon}</div>
                  <p className="text-[11px] text-slate-500 font-medium">{c.label}</p>
                </div>
              ))}
            </div>
            <div>
              <p className="text-slate-500 text-sm">Type a task above or pick an example</p>
              <p className="text-slate-400 text-xs mt-1">Agent40 classifies your task and executes it automatically</p>
            </div>
          </div>
        )}

      </main>

      <footer className="text-center py-4 border-t border-slate-100">
        <p className="text-xs text-slate-400">Agent40 · Autonomous AI Task Runner · Built with Next.js 14</p>
      </footer>
    </div>
  );
}
