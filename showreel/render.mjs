#!/usr/bin/env node
/**
 * Renders the El Conceptz reels to video. Two reels live here:
 *   reel.html       the 15-second showreel (default)
 *   plan-view.html  the 20-second "Plan View" drawing reel (--reel plan-view)
 *
 *   npm install                                # once, inside showreel/
 *   npm run render                             # full render to out/, web copy and poster to ../public/showreel/
 *   npm run render -- --beats                  # one frame per beat and a contact sheet, for review
 *   npm run render -- --at 1.6,10.0            # single frames at the given seconds
 *   npm run render -- --range 16,17,0.05       # a strip of frames from 16 s to 17 s, as a contact sheet
 *   npm run render -- --audio                  # the soundtrack only
 *   npm run render -- --reel plan-view ...     # any of the above for the Plan View reel
 *   npm run preview                            # serve the live page at http://127.0.0.1:4173/reel.html?play
 *
 * Frames come from the installed Google Chrome: 60 fps with three subframes each, blended by
 * ffmpeg's tmix for motion blur, then muxed with the soundtrack the page renders offline.
 */
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createReadStream, existsSync, promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import ffmpegPath from "ffmpeg-static";

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, "..", "public");
const webDir = path.join(publicDir, "showreel");
const FPS = 60,
  SUB = 3,
  W = 1920,
  H = 1080;
/** Each reel: its page, length, output name, out/ subfolder and the poster frame's time. */
const REELS = {
  reel: { page: "reel.html", dur: 15, name: "el-conceptz-showreel", dir: "", poster: 10.62 },
  "plan-view": {
    page: "plan-view.html",
    dur: 20,
    name: "el-conceptz-plan-view",
    dir: "plan-view",
    poster: 13.9,
  },
};
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
};

/** Serves the reel pages and their fonts, plus the site's own photographs and brand files. */
function serve(page, port = 0) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const fromPublic = url.startsWith("/images/") || url.startsWith("/brand/");
    const base = fromPublic ? publicDir : here;
    const file = path.join(base, url === "/" ? page : url);
    if (!file.startsWith(base + path.sep) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      "content-type": TYPES[path.extname(file)] ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

async function openPages(count, url) {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--force-color-profile=srgb", "--hide-scrollbars", "--font-render-hinting=none"],
  });
  const pages = await Promise.all(
    [...Array(count)].map(async () => {
      const page = await browser.newPage({
        viewport: { width: W, height: H },
        deviceScaleFactor: 1,
      });
      page.on("pageerror", (e) => console.error("page error:", e.message));
      page.on("console", (m) => m.type() === "error" && console.error("console:", m.text()));
      await page.goto(url, { waitUntil: "load" });
      await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
      return page;
    })
  );
  return { browser, pages };
}

async function shot(page, t, file, type = "jpeg") {
  await page.evaluate((tt) => window.seek(tt), t);
  await page.screenshot({
    path: file,
    type,
    ...(type === "jpeg" ? { quality: 95 } : {}),
    animations: "disabled",
    caret: "hide",
  });
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ["ignore", "inherit", "inherit"] });
    p.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`${path.basename(cmd)} exited with ${code}`))
    );
  });
}
const ffmpeg = (args) => run(ffmpegPath, ["-hide_banner", "-loglevel", "error", "-y", ...args]);
/**
 * Browsers decode untagged HD video as BT.709, so frames are converted to BT.709 (from the
 * JPEG screenshots' full-range BT.601) and the stream is tagged; otherwise the brand orange
 * plays back noticeably brighter than #F4510A.
 */
const TO_709 = "scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv";
const TAG_709 = [
  "-colorspace",
  "bt709",
  "-color_primaries",
  "bt709",
  "-color_trc",
  "bt709",
  "-color_range",
  "tv",
];

async function renderAudio(page, outDir, name) {
  const b64 = await page.evaluate(() => window.renderAudio());
  const file = path.join(outDir, `${name}.wav`);
  await fs.writeFile(file, Buffer.from(b64, "base64"));
  return file;
}

/** Renders frames at the given times into dir and tiles them into one contact sheet. */
async function sheet(page, times, dir, sheetFile, cols = 5) {
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
  for (let i = 0; i < times.length; i++)
    await shot(page, times[i], path.join(dir, `${String(i + 1).padStart(3, "0")}.png`), "png");
  const rows = Math.ceil(times.length / cols);
  await ffmpeg([
    "-framerate",
    "1",
    "-i",
    path.join(dir, "%03d.png"),
    "-vf",
    `scale=640:360,tile=${cols}x${rows}:padding=8:margin=8:color=0x222222`,
    "-frames:v",
    "1",
    sheetFile,
  ]);
}

async function main() {
  const argv = process.argv.slice(2);
  const flag = (name) => argv.includes(name);
  const value = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const key = value("--reel") ?? "reel";
  const R = REELS[key];
  if (!R) throw new Error(`unknown reel "${key}"; choose ${Object.keys(REELS).join(", ")}`);
  const DUR = R.dur,
    NAME = R.name;
  const outDir = path.join(here, "out", R.dir);
  await fs.mkdir(outDir, { recursive: true });

  if (flag("--preview")) {
    const server = await serve(R.page, 4173);
    console.log(`Live reel: http://127.0.0.1:4173/${R.page}?play  (click once for sound)`);
    return new Promise(() => server);
  }

  const server = await serve(R.page);
  const review = flag("--beats") || value("--at") || value("--range") || flag("--audio");
  const query = flag("--debug") ? "?debug" : "";
  const url = `http://127.0.0.1:${server.address().port}/${R.page}${query}`;
  const workers = review ? 1 : Math.max(2, Math.min(6, os.cpus().length - 3));
  const { browser, pages } = await openPages(workers, url);
  try {
    if (flag("--audio")) {
      console.log("audio:", await renderAudio(pages[0], outDir, NAME));
      return;
    }

    if (value("--at")) {
      for (const t of value("--at").split(",").map(Number)) {
        const file = path.join(outDir, `frame-${t.toFixed(2)}.png`);
        await shot(pages[0], t, file, "png");
        console.log(file);
      }
      return;
    }

    if (value("--range")) {
      const [a, c, step] = value("--range").split(",").map(Number);
      const times = [];
      for (let t = a; t <= c + 1e-9; t += step) times.push(Math.round(t * 1000) / 1000);
      const file = path.join(outDir, `range-${a}-${c}.jpg`);
      await sheet(pages[0], times, path.join(outDir, "range"), file, Number(value("--cols") ?? 5));
      console.log("range sheet:", file);
      return;
    }

    if (flag("--beats")) {
      const offset = Number(value("--offset") ?? 0.3);
      const times = [...Array(Math.round(DUR / 0.5))].map((_, i) => i * 0.5 + offset);
      const file = path.join(outDir, "beats-sheet.jpg");
      await sheet(pages[0], times, path.join(outDir, "beats"), file);
      console.log("beats:", path.join(outDir, "beats"), "\nsheet:", file);
      return;
    }

    // Full render: 60 fps x 3 subframes, centred on each frame's time.
    const frames = path.join(outDir, "frames");
    await fs.rm(frames, { recursive: true, force: true });
    await fs.mkdir(frames, { recursive: true });
    const total = FPS * DUR * SUB;
    const timeOf = (i) =>
      Math.max(0, (Math.floor(i / SUB) + ((i % SUB) - (SUB - 1) / 2) / SUB) / FPS);
    let next = 0,
      done = 0;
    const started = Date.now();
    await Promise.all(
      pages.map(async (page) => {
        for (let i = next++; i < total; i = next++) {
          await shot(page, timeOf(i), path.join(frames, `${String(i).padStart(5, "0")}.jpg`));
          if (++done % 180 === 0)
            console.log(
              `  ${done}/${total} subframes, ${((Date.now() - started) / 1000).toFixed(0)}s`
            );
        }
      })
    );
    const wav = await renderAudio(pages[0], outDir, NAME);
    const silent = path.join(outDir, `${NAME}-video.mp4`);
    await ffmpeg([
      "-framerate",
      String(FPS * SUB),
      "-i",
      path.join(frames, "%05d.jpg"),
      "-vf",
      `tmix=frames=${SUB}:weights='1 1 1',select='eq(mod(n\\,${SUB})\\,${SUB - 1})',setpts=N/(${FPS}*TB),${TO_709},format=yuv420p`,
      "-r",
      String(FPS),
      "-c:v",
      "libx264",
      "-preset",
      "slow",
      "-crf",
      "14",
      ...TAG_709,
      "-movflags",
      "+faststart",
      silent,
    ]);
    const master = path.join(outDir, `${NAME}.mp4`);
    await ffmpeg([
      "-i",
      silent,
      "-i",
      wav,
      "-map",
      "0:v",
      "-map",
      "1:a",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "256k",
      "-shortest",
      "-movflags",
      "+faststart",
      master,
    ]);
    // A lighter copy for the website, and a poster frame.
    await fs.mkdir(webDir, { recursive: true });
    await ffmpeg([
      "-i",
      master,
      "-c:v",
      "libx264",
      "-preset",
      "slow",
      "-crf",
      "21",
      "-maxrate",
      "9M",
      "-bufsize",
      "18M",
      "-pix_fmt",
      "yuv420p",
      ...TAG_709,
      "-c:a",
      "aac",
      "-b:a",
      "160k",
      "-movflags",
      "+faststart",
      path.join(webDir, `${NAME}.mp4`),
    ]);
    await ffmpeg([
      "-ss",
      String(R.poster),
      "-i",
      master,
      "-frames:v",
      "1",
      "-vf",
      "scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=full",
      "-q:v",
      "3",
      path.join(webDir, `${NAME}-poster.jpg`),
    ]);
    console.log("master:", master, "\nweb:", path.join(webDir, `${NAME}.mp4`));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
