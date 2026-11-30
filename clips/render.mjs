import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright";

const SITE = resolve(new URL("..", import.meta.url).pathname);
const [name, ...rest] = process.argv.slice(2);
const fps = Number(rest[rest.indexOf("--fps") + 1]) || 30;
const stills = rest.includes("--frames-only") ? rest[rest.indexOf("--frames-only") + 1].split(",").map(Number) : null;
const TYPES = { ".json": "application/json", ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf" };

const server = createServer((req, res) => {
  const path = join(SITE, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!path.startsWith(SITE) || !existsSync(path) || statSync(path).isDirectory()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" });
  createReadStream(path).pipe(res);
}).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
const port = server.address().port;

const out = join(SITE, "public", "video");
const frames = join(SITE, "clips", ".frames", name);
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${port}/clips/${name}.html`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForFunction(() => typeof window.render === "function");
const duration = await page.evaluate(() => window.duration);

const shoot = async (t, file) => {
  await page.evaluate((time) => window.render(time), t);
  await page.screenshot({ path: file, type: "jpeg", quality: 92 });
};

if (stills) {
  for (const t of stills) await shoot(t, join(frames, `still-${t}.jpg`));
  console.log(`stills in ${frames}`);
} else {
  const total = Math.round(duration * fps);
  for (let i = 0; i <= total; i += 1) await shoot(i / fps, join(frames, `f${String(i).padStart(5, "0")}.jpg`));
  await shoot(duration, join(out, `empira-${name}-poster.jpg`));
  await shoot(duration, join(out, `empira-${name}-end.jpg`));
  await new Promise((ok, fail) => {
    const ff = spawn("ffmpeg", ["-v", "error", "-y", "-framerate", String(fps), "-i", join(frames, "f%05d.jpg"),
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-preset", "slow", "-movflags", "+faststart",
      join(out, `empira-${name}.mp4`)], { stdio: "inherit" });
    ff.on("exit", (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg ${code}`))));
  });
  rmSync(frames, { recursive: true, force: true });
  console.log(`public/video/empira-${name}.mp4 (${duration}s at ${fps} fps)`);
}
await browser.close();
server.close();
