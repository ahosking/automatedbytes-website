// Backs up the footer receipt. For every page in every theme:
//   1. axe-core finds no WCAG 2.1 A/AA violations
//   2. the page makes no third-party requests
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

await browser.close();
server.close();
process.exit(failures ? 1 : 0);
