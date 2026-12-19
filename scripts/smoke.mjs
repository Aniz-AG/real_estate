#!/usr/bin/env node
/*
 * Smoke check: loads the key pages at phone, tablet and desktop widths,
 * saves full-page screenshots and fails on:
 *   - a page that errors (HTTP >= 400, uncaught exception, console error)
 *   - content wider than the screen (sideways scrolling)
 *   - /admin rendering for a logged-out visitor
 *
 * Usage
 *   npm run build && npm run smoke                 # starts `next start` itself
 *   npm run smoke -- --label baseline              # screenshots go to scripts/smoke-out/baseline
 *   SMOKE_URL=http://localhost:3000 npm run smoke  # use a server that is already running
 *   npm run smoke -- --only home,browse --widths 390
 */
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const LABEL = arg("label", "latest");
const WIDTHS = arg("widths", "360,390,768,1280").split(",").map(Number);
const ONLY = arg("only", "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const OUT = path.join(root, "scripts", "smoke-out", LABEL);
const PORT = 3123;

// Console messages that come from the environment, not from our code.
const IGNORED_CONSOLE = [
  /Download the React DevTools/i,
  /\[Fast Refresh\]/i,
];

async function isUp(url) {
  try {
    const res = await fetch(url, { redirect: "manual" });
    return res.status > 0;
  } catch {
    return false;
  }
}

async function startServer() {
  const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
  const child = spawn(process.execPath, [nextBin, "start", "-p", String(PORT)], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(PORT) },
  });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const url = `http://localhost:${PORT}`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) break;
    if (await isUp(url)) return { url, child };
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error(
    `Could not start "next start" on port ${PORT}. Run "npm run build" first.\n${log.slice(-2000)}`,
  );
}

// Scroll top to bottom so scroll-triggered reveals play, then back to the top.
async function scrollThrough(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const step = Math.max(200, Math.floor(window.innerHeight * 0.7));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await wait(140);
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await wait(400);
    window.scrollTo(0, 0);
    await wait(500);
  });
}

// Measures sideways overflow with the global `overflow-x: hidden` switched off,
// so content that is wider than the screen can't hide behind it. Elements
// inside a container that clips them on purpose (carousels, marquees) don't count.
async function findOverflow(page) {
  return page.evaluate(() => {
    const style = document.createElement("style");
    style.textContent = "html,body,#__next{overflow-x:visible!important}";
    document.head.appendChild(style);
    const vw = document.documentElement.clientWidth;
    const excess = document.documentElement.scrollWidth - vw;
    const offenders = [];
    if (excess > 1) {
      const clips = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const ox = getComputedStyle(p).overflowX;
          if (ox !== "visible") return true;
        }
        return false;
      };
      for (const el of document.body.querySelectorAll("*")) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.right <= vw + 1) continue;
        if (clips(el)) continue;
        const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 4).join(".") : "";
        offenders.push(`${el.tagName.toLowerCase()}${cls ? "." + cls : ""} (right edge ${Math.round(r.right)}px)`);
        if (offenders.length >= 5) break;
      }
    }
    style.remove();
    return { excess: Math.max(0, excess), offenders };
  });
}

async function firstPropertyId(base) {
  try {
    const res = await fetch(`${base}/api/property/latest`);
    const data = await res.json();
    return data?.properties?.[0]?._id || null;
  } catch {
    return null;
  }
}

async function checkPage(browser, base, target, width) {
  const mobile = width < 768;
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 780 : 900 },
    isMobile: mobile,
    hasTouch: width < 1024,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (err) => problems.push(`uncaught: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (IGNORED_CONSOLE.some((re) => re.test(text))) return;
    // The sign-in check answers 401 for every logged-out visitor; that's expected.
    if (/status of 401/.test(text) && /\/api\/user\/me(\?|$)/.test(msg.location()?.url || "")) return;
    problems.push(`console: ${text.slice(0, 300)}`);
  });

  let response;
  try {
    response = await page.goto(base + target.path, { waitUntil: "domcontentloaded", timeout: 60000 });
  } catch (err) {
    problems.push(`navigation failed: ${err.message}`);
  }
  if (response && response.status() >= 400) problems.push(`HTTP ${response.status()}`);
  await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});

  if (target.expectRedirectTo) {
    try {
      await page.waitForURL((u) => u.pathname.startsWith(target.expectRedirectTo), { timeout: 20000 });
    } catch {
      problems.push(`expected a redirect to ${target.expectRedirectTo}, stayed on ${new URL(page.url()).pathname}`);
    }
  }

  if (await page.getByText("Application error", { exact: false }).count()) {
    problems.push("Next.js application error screen");
  }

  await scrollThrough(page);
  await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
  const file = path.join(OUT, `${target.name}@${width}.png`);
  await page.screenshot({ path: file, fullPage: true });

  const overflow = await findOverflow(page);
  if (overflow.excess > 1) {
    problems.push(`content is ${overflow.excess}px wider than the screen: ${overflow.offenders.join("; ") || "source not found"}`);
  }

  await context.close();
  return { page: target.name, width, problems, screenshot: path.relative(root, file) };
}

async function main() {
  let base = process.env.SMOKE_URL || arg("url", "");
  let server = null;
  if (!base) {
    server = await startServer();
    base = server.url;
  } else if (!(await isUp(base))) {
    throw new Error(`Nothing is answering at ${base}`);
  }
  base = base.replace(/\/$/, "");

  const propertyId = await firstPropertyId(base);
  const targets = [
    { name: "home", path: "/" },
    { name: "browse", path: "/browse" },
    propertyId && { name: "property", path: `/property/${propertyId}` },
    { name: "login", path: "/login" },
    { name: "admin", path: "/admin", expectRedirectTo: "/login" },
  ].filter(Boolean).filter((t) => !ONLY.length || ONLY.includes(t.name));

  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const target of targets) {
      for (const width of WIDTHS) {
        const result = await checkPage(browser, base, target, width);
        results.push(result);
        const mark = result.problems.length ? "FAIL" : "ok  ";
        console.log(`${mark} ${target.name.padEnd(9)} ${String(width).padStart(4)}px  ${result.screenshot}`);
        for (const p of result.problems) console.log(`       - ${p}`);
      }
    }
  } finally {
    await browser.close();
    if (server) server.child.kill();
  }

  if (!propertyId && (!ONLY.length || ONLY.includes("property"))) {
    console.log("note: no listing found via /api/property/latest, so the property page was skipped");
  }
  await writeFile(
    path.join(OUT, "report.json"),
    JSON.stringify({ base, label: LABEL, at: new Date().toISOString(), results }, null, 2),
  );
  const failed = results.filter((r) => r.problems.length);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots: ${path.relative(root, OUT)}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
