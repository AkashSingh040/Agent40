/* eslint-disable @next/next/no-img-element */
"use client";

interface HackerNewsItem {
  objectID: string;
  title:    string;
  url:      string;
  points:   number;
  author:   string;
  num_comments: number;
}

interface RandomUserResult {
  results: {
    name:     { first: string; last: string };
    email:    string;
    picture:  { large: string };
    gender:   string;
    location: { city: string; country: string };
    phone:    string;
  }[];
}

interface GoogleSearchItem {
  title:       string;
  url:         string;
  displayUrl?: string;
  description?: string;
  hostname?:   string;
}

// ── HackerNews card ──────────────────────────────────────────────────────────

function HackerNewsCard({ data }: { data: { hits: HackerNewsItem[] } }) {
  if (!data?.hits?.length) {
    return <EmptyState icon="📰" label="No results found" />;
  }
  return (
    <div className="space-y-1 py-2">
      {data.hits.slice(0, 15).map((item, i) => (
        <a key={item.objectID} href={item.url || `https://news.ycombinator.com/item?id=${item.objectID}`}
          target="_blank" rel="noopener noreferrer"
          className="flex items-start gap-3 px-4 py-2.5 rounded-xl hover:bg-orange-50 hover:border-orange-200 border border-transparent transition-all group">
          <span className="text-[11px] font-mono text-slate-300 w-5 text-right flex-shrink-0 mt-0.5 select-none">{i + 1}.</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-800 group-hover:text-orange-700 transition-colors leading-snug line-clamp-1">{item.title}</p>
            <div className="flex items-center gap-3 mt-1 text-[10px] font-mono text-slate-400">
              <span className="text-orange-500 font-semibold">▲ {item.points?.toLocaleString()}</span>
              <span>{item.author}</span>
              <span className="ml-auto group-hover:text-slate-600">{item.num_comments} comments</span>
            </div>
          </div>
        </a>
      ))}
    </div>
  );
}

// ── RandomUser card ──────────────────────────────────────────────────────────

function RandomUserCard({ data }: { data: RandomUserResult }) {
  const users = data?.results;
  if (!users?.length) return <EmptyState icon="👤" label="No user data" />;

  return (
    <div className="p-4 space-y-3">
      {users.slice(0, 5).map((user, i) => {
        const name = `${user.name.first} ${user.name.last}`;
        const loc  = `${user.location.city}, ${user.location.country}`;
        return (
          <div key={i} className="flex items-center gap-4 p-3 rounded-xl border border-slate-200 bg-slate-50 hover:border-slate-300 transition-colors">
            <img src={user.picture.large} alt={name}
              className="w-12 h-12 rounded-full border-2 border-white shadow-sm object-cover flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900 capitalize">{name}</p>
                <span className="text-[10px] font-medium text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded-full capitalize">{user.gender}</span>
              </div>
              <p className="text-[11px] text-sky-600 font-mono mt-0.5 truncate">{user.email}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">📍 {loc}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Google Search card ───────────────────────────────────────────────────────

function GoogleSearchCard({ data }: { data: GoogleSearchItem[] }) {
  if (!Array.isArray(data) || !data.length) return <EmptyState icon="🔍" label="No search results" />;

  return (
    <div className="space-y-0.5 py-2">
      {data.slice(0, 10).map((item, i) => {
        let favicon = "";
        try { favicon = `https://www.google.com/s2/favicons?domain=${new URL(item.url).hostname}&sz=16`; } catch { /* skip */ }

        return (
          <a key={i} href={item.url} target="_blank" rel="noopener noreferrer"
            className="block px-4 py-2.5 rounded-xl hover:bg-sky-50 hover:border-sky-200 border border-transparent transition-all group">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[11px] font-mono text-slate-300 w-5 text-right flex-shrink-0 select-none">{i + 1}.</span>
              {favicon && <img src={favicon} alt="" className="w-3.5 h-3.5 flex-shrink-0" />}
              <span className="text-[10px] font-mono text-emerald-600 truncate">{item.displayUrl ?? item.url}</span>
            </div>
            <p className="text-sm font-medium text-sky-700 group-hover:text-sky-800 transition-colors leading-snug line-clamp-1 ml-5">{item.title}</p>
            {item.description && <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed ml-5">{item.description}</p>}
          </a>
        );
      })}
    </div>
  );
}

// ── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({ icon, label }: { icon: string; label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center gap-2">
      <span className="text-4xl">{icon}</span>
      <p className="text-slate-400 text-sm">{label}</p>
    </div>
  );
}

// ── Public dispatcher ────────────────────────────────────────────────────────

interface ResultsViewProps {
  type: string;
  data: unknown;
}

export function ResultsView({ type, data }: ResultsViewProps) {
  if (!data) return null;
  if (type === "hackernews")   return <HackerNewsCard  data={data as { hits: HackerNewsItem[] }} />;
  if (type === "random_user")  return <RandomUserCard  data={data as RandomUserResult} />;
  if (type === "google_search") return <GoogleSearchCard data={data as GoogleSearchItem[]} />;
  return (
    <div className="m-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
      <pre className="text-[11px] font-mono text-slate-600 overflow-auto whitespace-pre-wrap break-all">
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  );
}
