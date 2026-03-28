/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest } from "next/server";
import { chat } from "@/lib/openai";
import { googleSearch } from "@/lib/apify";

export type TaskType = "hackernews" | "google_search" | "random_user" | "browse_url" | "browser_task";

// ── Streamed event shapes ──────────────────────────────────────────────────────
export type FeedEvent =
  | { kind: "thinking";     text: string }
  | { kind: "classified";   type: TaskType }
  | { kind: "navigate";     url: string; label: string; favicon: string }
  | { kind: "request";      method: string; path: string; body?: string }
  | { kind: "response";     status: number; ms: number; count?: number }
  | { kind: "extract";      text: string }
  | { kind: "hn_item";      index: number; title: string; url: string; hnUrl: string; points: number; comments: number; author: string }
  | { kind: "user_item";    index: number; name: string; email: string; location: string; avatar: string; gender: string; phone: string }
  | { kind: "search_item";  index: number; title: string; url: string; displayUrl: string; description: string }
  | { kind: "browse_page";  title: string; url: string; hostname: string; description: string; sections: { heading: string; content: string }[]; links: { text: string; url: string }[] }
  | { kind: "screenshot";   image: string; url: string; label: string }
  | { kind: "agent_action"; actionType: string; description: string }
  | { kind: "agent_thought"; text: string }
  | { kind: "complete";     count: number; taskType: TaskType }
  | { kind: "done";         type: TaskType; data: unknown }
  | { kind: "error";        message: string };

// ── Helpers ────────────────────────────────────────────────────────────────────

function createSender(controller: ReadableStreamDefaultController) {
  const enc = new TextEncoder();
  return (event: FeedEvent) =>
    controller.enqueue(enc.encode(JSON.stringify(event) + "\n"));
}

// ── Classifiers ────────────────────────────────────────────────────────────────

async function classifyTask(task: string): Promise<TaskType> {
  const raw = await chat(task, {
    model: "gpt-4o-mini",
    temperature: 0,
    maxTokens: 15,
    systemPrompt: `You are a task classifier. Given a user task, reply with exactly one word:
- "hackernews"    → fetch tech news, hacker news, trending posts
- "google_search" → search the web, find information online
- "random_user"   → generate or fetch a random user / person
- "browser_task"  → anything involving opening, visiting, browsing a website, doing something ON a site, filling a form, creating an account, logging in, clicking something (e.g. "open youtube", "create gmail", "sign up for twitter", "search for X on google", "go to amazon and find laptops", "visit reddit")
- "browse_url"    → ONLY if they want to read/summarize a page content without interaction

Default to "browser_task" for anything involving a real website action.`,
  });
  const label = raw.trim().toLowerCase() as TaskType;
  const valid: TaskType[] = ["hackernews", "google_search", "random_user", "browse_url", "browser_task"];
  return valid.includes(label) ? label : "google_search";
}

async function extractUrl(task: string): Promise<string> {
  const raw = await chat(task, {
    model: "gpt-4o-mini",
    temperature: 0,
    maxTokens: 60,
    systemPrompt: `Extract or infer the target URL from the user's task. Return only the full URL starting with https://. Examples:
- "open youtube" → https://youtube.com
- "visit reddit.com/r/programming" → https://reddit.com/r/programming
- "go to github" → https://github.com
- "what's on amazon" → https://amazon.com
Return only the URL, nothing else.`,
  });
  let url = raw.trim().replace(/[`'"]/g, "");
  if (!url.startsWith("http")) url = "https://" + url;
  return url;
}

// ── Task runners ───────────────────────────────────────────────────────────────

async function runHackerNews(send: (e: FeedEvent) => void): Promise<unknown> {
  const url = "https://hn.algolia.com/api/v1/search?tags=front_page";
  send({ kind: "navigate", url, label: "HN Algolia Search API", favicon: "https://news.ycombinator.com/favicon.ico" });
  send({ kind: "request",  method: "GET", path: "/api/v1/search?tags=front_page" });

  const t0  = Date.now();
  const res = await fetch(url, { next: { revalidate: 0 } });
  const ms  = Date.now() - t0;
  if (!res.ok) throw new Error(`HackerNews API error: ${res.status}`);

  const json = await res.json();
  const hits: any[] = json.hits ?? [];

  send({ kind: "response", status: 200, ms, count: hits.length });
  send({ kind: "extract",  text: `Parsing ${hits.length} front-page stories...` });

  for (const [i, hit] of hits.slice(0, 20).entries()) {
    send({
      kind: "hn_item", index: i + 1,
      title:    hit.title ?? "(no title)",
      url:      hit.url ?? `https://news.ycombinator.com/item?id=${hit.objectID}`,
      hnUrl:    `https://news.ycombinator.com/item?id=${hit.objectID}`,
      points:   hit.points       ?? 0,
      comments: hit.num_comments ?? 0,
      author:   hit.author       ?? "unknown",
    });
  }
  send({ kind: "complete", count: hits.length, taskType: "hackernews" });
  return hits;
}

async function runRandomUser(send: (e: FeedEvent) => void): Promise<unknown> {
  const url = "https://randomuser.me/api/?results=5";
  send({ kind: "navigate", url, label: "Random User API", favicon: "https://randomuser.me/favicon.ico" });
  send({ kind: "request",  method: "GET", path: "/api/?results=5" });

  const t0  = Date.now();
  const res = await fetch(url, { next: { revalidate: 0 } });
  const ms  = Date.now() - t0;
  if (!res.ok) throw new Error(`RandomUser API error: ${res.status}`);

  const json    = await res.json();
  const results: any[] = json.results ?? [];

  send({ kind: "response", status: 200, ms, count: results.length });
  send({ kind: "extract",  text: `Generating ${results.length} random user profiles...` });

  for (const [i, u] of results.entries()) {
    send({
      kind: "user_item", index: i + 1,
      name:     `${u.name?.first ?? ""} ${u.name?.last ?? ""}`.trim(),
      email:    u.email ?? "",
      location: [u.location?.city, u.location?.country].filter(Boolean).join(", "),
      avatar:   u.picture?.medium ?? "",
      gender:   u.gender ?? "",
      phone:    u.phone  ?? "",
    });
  }
  send({ kind: "complete", count: results.length, taskType: "random_user" });
  return results;
}

async function runGoogleSearch(task: string, send: (e: FeedEvent) => void): Promise<unknown> {
  const url = "https://api.apify.com/v2/acts/apify~google-search-scraper/run-sync-get-dataset-items";
  send({ kind: "navigate", url, label: "Apify · Google Search Scraper", favicon: "https://apify.com/favicon.ico" });
  send({ kind: "request",  method: "POST", path: "/run-sync-get-dataset-items", body: `query: "${task}"` });

  const t0   = Date.now();
  const data = await googleSearch(task) as any[];
  const ms   = Date.now() - t0;

  send({ kind: "response", status: 200, ms, count: data.length });
  send({ kind: "extract",  text: `Extracting ${data.length} search results...` });

  for (const [i, item] of data.slice(0, 15).entries()) {
    let displayUrl = item.displayedUrl ?? item.url ?? item.link ?? "";
    try { displayUrl = decodeURIComponent(displayUrl); } catch { /* keep */ }
    send({
      kind: "search_item", index: i + 1,
      title:       item.title ?? "(no title)",
      url:         item.url ?? item.link ?? "#",
      displayUrl,
      description: item.description ?? "",
    });
  }
  send({ kind: "complete", count: data.length, taskType: "google_search" });
  return data;
}

async function runBrowserTask(task: string, send: (e: FeedEvent) => void): Promise<void> {
  const { runBrowserAgent } = await import("@/lib/browser-agent");
  send({ kind: "navigate", url: "https://www.google.com", label: "Launching Chromium browser...", favicon: "https://www.google.com/favicon.ico" });
  await runBrowserAgent(task, send, 15);
  send({ kind: "complete", count: 0, taskType: "browser_task" });
}

async function runBrowseUrl(task: string, send: (e: FeedEvent) => void): Promise<unknown> {
  // Step 1: extract / infer the URL
  send({ kind: "thinking", text: "Extracting target URL from task..." });
  const targetUrl = await extractUrl(task);

  let hostname = targetUrl;
  try { hostname = new URL(targetUrl).hostname.replace("www.", ""); } catch { /* keep */ }

  const favicon  = `https://www.google.com/s2/favicons?domain=${hostname}&sz=32`;
  const jinaUrl  = `https://r.jina.ai/${targetUrl}`;

  send({ kind: "navigate", url: targetUrl, label: hostname, favicon });
  send({ kind: "request",  method: "GET", path: jinaUrl, body: "via Jina Reader API" });

  // Step 2: fetch page via Jina.ai (converts any URL → clean markdown)
  const t0  = Date.now();
  const res = await fetch(jinaUrl, {
    headers: {
      "Accept":          "text/plain",
      "X-Return-Format": "markdown",
      "X-Timeout":       "15",
    },
  });
  const ms = Date.now() - t0;

  if (!res.ok) throw new Error(`Could not read page (${res.status}). The site may block bots.`);
  const markdown = await res.text();

  send({ kind: "response", status: 200, ms });
  send({ kind: "extract",  text: `Reading and parsing page content from ${hostname}...` });

  // Step 3: parse markdown into sections + links
  const lines = markdown.split("\n");

  // Title: first # heading
  const titleLine  = lines.find((l) => /^#{1,2}\s/.test(l));
  const title      = titleLine ? titleLine.replace(/^#+\s+/, "").trim() : hostname;

  // Description: first non-heading, non-empty paragraph
  let description = "";
  for (const l of lines) {
    if (!l.startsWith("#") && l.trim().length > 40 && !l.startsWith("!") && !l.startsWith("[")) {
      description = l.trim().slice(0, 200);
      break;
    }
  }

  // Sections: group by ## headings
  const sections: { heading: string; content: string }[] = [];
  let cur: { heading: string; buf: string[] } = { heading: "", buf: [] };
  for (const l of lines) {
    if (/^#{2,3}\s/.test(l)) {
      if (cur.buf.length > 0) {
        sections.push({ heading: cur.heading, content: cur.buf.slice(0, 8).join("\n").trim() });
      }
      cur = { heading: l.replace(/^#+\s+/, "").trim(), buf: [] };
      if (sections.length >= 10) break;
    } else if (l.trim() && !l.startsWith("#") && !l.startsWith("!")) {
      cur.buf.push(l.trim());
    }
  }
  if (cur.buf.length > 0 && sections.length < 10) {
    sections.push({ heading: cur.heading, content: cur.buf.slice(0, 8).join("\n").trim() });
  }

  // Links: markdown [text](url) pattern
  const linkRe = /\[([^\]]{2,60})\]\((https?:\/\/[^)]+)\)/g;
  const links: { text: string; url: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(markdown)) !== null && links.length < 12) {
    links.push({ text: m[1].trim(), url: m[2] });
  }

  const payload = { title, url: targetUrl, hostname, description, sections: sections.slice(0, 8), links };
  send({ kind: "browse_page", ...payload });
  send({ kind: "complete", count: sections.length, taskType: "browse_url" });
  return payload;
}

// ── Route handler ──────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  let task: string;
  try {
    const body = await req.json();
    task = typeof body?.task === "string" ? body.task.trim() : "";
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), { status: 400 });
  }
  if (!task) {
    return new Response(JSON.stringify({ error: "Field 'task' is required." }), { status: 400 });
  }

  const stream = new ReadableStream({
    async start(controller) {
      const send = createSender(controller);
      try {
        send({ kind: "thinking", text: "Classifying task with AI..." });
        const type = await classifyTask(task);
        send({ kind: "classified", type });

        let data: unknown;
        if      (type === "hackernews")    data = await runHackerNews(send);
        else if (type === "random_user")   data = await runRandomUser(send);
        else if (type === "browse_url")    data = await runBrowseUrl(task, send);
        else if (type === "browser_task") { await runBrowserTask(task, send); data = null; }
        else                               data = await runGoogleSearch(task, send);

        send({ kind: "done", type, data });
      } catch (err) {
        send({ kind: "error", message: err instanceof Error ? err.message : "Unknown error" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type":          "text/plain; charset=utf-8",
      "Cache-Control":         "no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
