import { visionChat } from "@/lib/openai";
import type { FeedEvent } from "@/app/api/agent/route";

// ── Action schema that GPT-4o returns ────────────────────────────────────────

type AgentAction =
  | { action: "navigate";     url: string;        description: string }
  | { action: "click";        element: string;    description: string }
  | { action: "type";         element: string;    text: string; description: string }
  | { action: "press";        key: string;        description: string }
  | { action: "scroll";       direction: "up" | "down"; description: string }
  | { action: "wait";         ms: number;         description: string }
  | { action: "done";         description: string }
  | { action: "failed";       reason: string;     description: string };

const AGENT_SYSTEM_PROMPT = `You are an AI browser agent controlling a real Chromium browser.
You receive a screenshot of the current browser state and must decide the next single action.

Respond with ONLY a valid JSON object — no markdown fences, no explanation, just JSON.

Available actions:
{"action":"navigate","url":"https://...","description":"why"}
{"action":"click","element":"describe the element to click (button label, link text, placeholder, aria label)","description":"why"}
{"action":"type","element":"describe the input field","text":"text to type","description":"why"}
{"action":"press","key":"Enter","description":"why"}
{"action":"scroll","direction":"down","description":"why"}
{"action":"wait","ms":1500,"description":"why"}
{"action":"done","description":"what was accomplished"}
{"action":"failed","reason":"why it cannot be done","description":"explanation"}

Rules:
- Prefer descriptive element names over CSS selectors
- Always navigate to the right page before interacting
- For Google search: type in the search box, then press Enter
- For forms: fill fields one at a time
- If a CAPTCHA or phone verification appears, set action to "failed"
- Keep descriptions concise`;

// ── Find system Chrome / Edge executable ─────────────────────────────────────

function findSystemChrome(): string {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    String(process.env.LOCALAPPDATA) + "\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  const fs = require("fs") as typeof import("fs");
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch { /* skip */ }
  }
  return "";
}

// ── Main browser agent loop ───────────────────────────────────────────────────

export async function runBrowserAgent(
  task: string,
  send: (e: FeedEvent) => void,
  maxSteps = 15
): Promise<void> {
  const { chromium } = await import("playwright");

  // Try system browsers in order — no extra download needed
  let browser;
  const attempts: Array<() => Promise<typeof browser>> = [
    () => chromium.launch({ channel: "chrome",  headless: true }),
    () => chromium.launch({ channel: "msedge",  headless: true }),
    () => chromium.launch({ channel: "chrome-beta", headless: true }),
    () => chromium.launch({
      headless: true,
      executablePath: findSystemChrome(),
    }),
  ];

  for (const attempt of attempts) {
    try { browser = await attempt(); break; } catch { /* try next */ }
  }

  if (!browser) {
    throw new Error(
      "No browser found. Please install Google Chrome or Microsoft Edge, then try again."
    );
  }

  const context = await browser.newContext({
    viewport:  { width: 1280, height: 720 },
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
  });
  const page = await context.newPage();

  const shot = async (label?: string) => {
    const buf = await page.screenshot({ type: "jpeg", quality: 70, fullPage: false });
    send({
      kind:  "screenshot",
      image: buf.toString("base64"),
      url:   page.url(),
      label: label ?? page.url(),
    } as FeedEvent);
  };

  try {
    // Start at Google
    await page.goto("https://www.google.com", { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(800);
    await shot("Starting at Google");

    for (let step = 1; step <= maxSteps; step++) {
      // Capture current state
      const screenshotBuf = await page.screenshot({ type: "jpeg", quality: 70, fullPage: false });
      const b64 = screenshotBuf.toString("base64");
      const currentUrl = page.url();

      send({
        kind:  "screenshot",
        image: b64,
        url:   currentUrl,
        label: `Step ${step} — ${currentUrl}`,
      } as FeedEvent);

      // Ask GPT-4o what to do
      const rawJson = await visionChat(
        b64,
        `Task: ${task}\nCurrent URL: ${currentUrl}\nStep: ${step}/${maxSteps}\n\nWhat is the single best next action?`,
        AGENT_SYSTEM_PROMPT,
        400
      );

      // Parse action
      let action: AgentAction;
      try {
        const cleaned = rawJson.trim().replace(/^```json?\s*/i, "").replace(/```\s*$/,"");
        action = JSON.parse(cleaned);
      } catch {
        const m = rawJson.match(/\{[\s\S]*\}/);
        if (m) {
          action = JSON.parse(m[0]);
        } else {
          send({ kind: "agent_thought", text: `Could not parse AI response: ${rawJson.slice(0, 100)}` } as FeedEvent);
          continue;
        }
      }

      send({ kind: "agent_action", actionType: action.action, description: action.description } as FeedEvent);

      if (action.action === "done") {
        await shot("Task complete");
        break;
      }

      if (action.action === "failed") {
        throw new Error(action.reason);
      }

      // ── Execute the action ─────────────────────────────────────────────────
      try {
        if (action.action === "navigate") {
          // Stream mid-navigation screenshots every 800ms while waiting
          const navDone = { done: false };
          const navShotLoop = (async () => {
            while (!navDone.done) {
              await page.waitForTimeout(800);
              if (navDone.done) break;
              try {
                const nb = await page.screenshot({ type: "jpeg", quality: 60, fullPage: false });
                send({ kind: "screenshot", image: nb.toString("base64"), url: page.url(), label: `Navigating…` } as FeedEvent);
              } catch { /* page may be mid-navigation */ }
            }
          })();
          try {
            await page.goto(action.url, { waitUntil: "domcontentloaded", timeout: 20000 });
          } catch { /* timeout is ok — page still partially loaded */ }
          navDone.done = true;
          await navShotLoop;
          await page.waitForTimeout(600);

        } else if (action.action === "click") {
          const found = await tryClick(page, action.element);
          if (!found) send({ kind: "agent_thought", text: `Could not find element: "${action.element}" — continuing` } as FeedEvent);
          await page.waitForTimeout(1000);

        } else if (action.action === "type") {
          await tryType(page, action.element, action.text);
          await page.waitForTimeout(500);

        } else if (action.action === "press") {
          await page.keyboard.press(action.key);
          await page.waitForTimeout(1000);

        } else if (action.action === "scroll") {
          const delta = action.direction === "down" ? 600 : -600;
          await page.evaluate((d: number) => window.scrollBy(0, d), delta);
          await page.waitForTimeout(500);

        } else if (action.action === "wait") {
          await page.waitForTimeout(Math.min(action.ms, 5000));
        }
      } catch (execErr) {
        send({
          kind: "agent_thought",
          text: `Action failed: ${execErr instanceof Error ? execErr.message : String(execErr)}`,
        } as FeedEvent);
        await page.waitForTimeout(500);
      }

      // Take a fresh screenshot after the action so the live window updates
      try {
        const afterBuf = await page.screenshot({ type: "jpeg", quality: 65, fullPage: false });
        send({ kind: "screenshot", image: afterBuf.toString("base64"), url: page.url(), label: page.url() } as FeedEvent);
      } catch { /* ignore */ }
    }
  } finally {
    await browser.close();
  }
}

// ── Click helper (tries multiple strategies) ──────────────────────────────────

async function tryClick(page: import("playwright").Page, desc: string): Promise<boolean> {
  const strategies = [
    () => page.getByRole("button",  { name: new RegExp(desc, "i") }).first().click({ timeout: 3000 }),
    () => page.getByRole("link",    { name: new RegExp(desc, "i") }).first().click({ timeout: 3000 }),
    () => page.getByText(desc, { exact: false }).first().click({ timeout: 3000 }),
    () => page.getByPlaceholder(new RegExp(desc, "i")).first().click({ timeout: 3000 }),
    () => page.getByLabel(new RegExp(desc, "i")).first().click({ timeout: 3000 }),
    () => page.locator(`[aria-label*="${desc}" i]`).first().click({ timeout: 3000 }),
    () => page.locator(desc).first().click({ timeout: 3000 }), // treat as CSS selector last
  ];

  for (const strategy of strategies) {
    try {
      await strategy();
      return true;
    } catch {
      // try next
    }
  }
  return false;
}

// ── Type helper ───────────────────────────────────────────────────────────────

async function tryType(page: import("playwright").Page, desc: string, text: string): Promise<void> {
  const strategies: Array<() => Promise<import("playwright").Locator>> = [
    () => Promise.resolve(page.getByPlaceholder(new RegExp(desc, "i")).first()),
    () => Promise.resolve(page.getByLabel(new RegExp(desc, "i")).first()),
    () => Promise.resolve(page.getByRole("textbox", { name: new RegExp(desc, "i") }).first()),
    () => Promise.resolve(page.locator(`input[name*="${desc}" i]`).first()),
    () => Promise.resolve(page.locator(`textarea[placeholder*="${desc}" i]`).first()),
    () => Promise.resolve(page.locator(desc).first()),
  ];

  for (const getLocator of strategies) {
    try {
      const loc = await getLocator();
      if (await loc.count() > 0) {
        await loc.click({ timeout: 3000 });
        await loc.fill(text, { timeout: 3000 });
        return;
      }
    } catch {
      // try next
    }
  }

  // Last resort: focus + keyboard
  await page.keyboard.type(text, { delay: 40 });
}
