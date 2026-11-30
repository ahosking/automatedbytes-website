// Backs up the footer receipt. For every page in every theme:
//   1. axe-core finds no WCAG 2.1 A/AA violations
//   2. the page makes no third-party requests
// Plus header checks axe can't do, at phone, tablet and laptop widths:
//   3. the sticky header stays one row (short enough not to eat the screen)
//   4. nothing you tab to ends up hidden behind it (WCAG 2.2 - 2.4.11)
//   5. "Skip to content" lands with the first heading fully visible
// Run locally:  npm install && npm run check
// CI:           .github/workflows/a11y.yml
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

const ROOT = process.cwd();
const PAGES = ["index", "services", "projects", "security-privacy", "about", "contact"];
const THEMES = ["light", "dark", "contrast"];
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2" };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
  try {
    const body = await readFile(join(ROOT, path || "index.html"));
    res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404); res.end();
  }
}).listen(0);
const origin = `http://localhost:${server.address().port}`;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let failures = 0;

for (const theme of THEMES) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript((t) => localStorage.setItem("ab-theme", t), theme);
  for (const name of PAGES) {
    const page = await context.newPage();
    const external = [];
    page.on("request", (r) => { if (!r.url().startsWith(origin) && !r.url().startsWith("data:")) external.push(r.url()); });
    await page.goto(`${origin}/${name}.html`, { waitUntil: "networkidle" });
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const label = `${name}.html [${theme}]`;
    if (violations.length || external.length) {
      failures++;
      console.error(`FAIL ${label}`);
      for (const v of violations) console.error(`  axe ${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      for (const u of external) console.error(`  third-party request: ${u}`);
    } else {
      console.log(`ok   ${label}`);
    }
    await page.close();
  }
  await context.close();
}

// ---------- Header checks (issue #4) ----------
const WIDTHS = [[320, 640], [360, 740], [390, 844], [768, 1024], [1024, 768], [1061, 800], [1100, 800], [1280, 800], [1440, 900]];
const MAX_HEADER = 96; // px - one row at every width
for (const [width, height] of WIDTHS) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  for (const name of PAGES) {
    await page.goto(`${origin}/${name}.html`, { waitUntil: "networkidle" });
    const label = `header ${name}.html @${width}px`;
    const problems = [];

    const headerH = await page.evaluate(() => document.querySelector(".site-header").getBoundingClientRect().height);
    if (headerH > MAX_HEADER) problems.push(`header is ${Math.round(headerH)}px tall (max ${MAX_HEADER})`);

    // Skip link: first heading must be fully below the header afterwards.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(150);
    const skip = await page.evaluate(() => {
      const hb = document.querySelector(".site-header").getBoundingClientRect().bottom;
      const h1 = document.querySelector("main h1").getBoundingClientRect().top;
      return { hb, h1 };
    });
    if (skip.h1 < skip.hb) problems.push(`after skip link the h1 is under the header (${Math.round(skip.h1)} < ${Math.round(skip.hb)})`);

    // Focus not obscured: walk backwards from the bottom of the page.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Shift+Tab");
      const hit = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body || el.closest(".site-header") || el.classList.contains("skip-link")) return null;
        const hb = document.querySelector(".site-header").getBoundingClientRect().bottom;
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return null;
        return r.top < hb - 1 ? (el.textContent || el.id || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40) : null;
      });
      if (hit) problems.push(`focus hidden under header: "${hit}"`);
      const atTop = await page.evaluate(() => document.activeElement && document.activeElement.closest(".site-header"));
      if (atTop) break;
    }

    if (problems.length) {
      failures++;
      console.error(`FAIL ${label}`);
      for (const p of [...new Set(problems)]) console.error(`  ${p}`);
    } else {
      console.log(`ok   ${label} (${Math.round(headerH)}px)`);
    }
  }
  await context.close();
}

await browser.close();
server.close();
process.exit(failures ? 1 : 0);
