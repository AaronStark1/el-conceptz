#!/usr/bin/env node
/**
 * Writes Cormorant Garamond letter outlines into plan-view.html, between the GLYPHS markers,
 * so the reel can trace, hatch and morph real letterforms with no runtime font parsing.
 *
 *   node glyphs.mjs
 *
 * Outlines come from the variable TTF in the Google Fonts repository (the same 4.001 outlines
 * as fonts/cormorant-garamond-latin.woff2, which fontkit cannot instance), cached in out/cache.
 * Coordinates are font units with y pointing down, origin on the baseline at the pen position.
 */
import path from "node:path";
import { spawnSync } from "node:child_process";
import { existsSync, promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const fontkit = require("fontkit");
const here = path.dirname(fileURLToPath(import.meta.url));
const TTF = path.join(here, "out", "cache", "CormorantGaramond-wght.ttf");
const TTF_URL =
  "https://github.com/google/fonts/raw/main/ofl/cormorantgaramond/CormorantGaramond%5Bwght%5D.ttf";
const HTML = path.join(here, "plan-view.html");

/** Every line of drawn type in the reel, with the weight it is set in. */
const LINES = {
  // The square that replaces the i's dot sits under the f's hook, so f and i get extra room.
  hook: { text: "From the first sketch", wght: 560, space: { 9: 46 } },
  close: { text: "to the last fitting.", wght: 540 },
};

const r1 = (v) => Math.round(v * 10) / 10;

/** fontkit path commands to SVG path data, one string per contour, y flipped to point down. */
function contours(glyphPath) {
  const out = [];
  let d = "";
  for (const { command, args } of glyphPath.commands) {
    const p = args.map((v, i) => r1(i % 2 ? -v : v));
    if (command === "moveTo") {
      if (d) out.push(d);
      d = `M${p[0]} ${p[1]}`;
    } else if (command === "lineTo") d += `L${p[0]} ${p[1]}`;
    else if (command === "quadraticCurveTo") d += `Q${p.join(" ")}`;
    else if (command === "bezierCurveTo") d += `C${p.join(" ")}`;
    else if (command === "closePath") d += "Z";
  }
  if (d) out.push(d);
  return out;
}

async function main() {
  if (!existsSync(TTF)) {
    await fs.mkdir(path.dirname(TTF), { recursive: true });
    const res = await fetch(TTF_URL);
    if (!res.ok) throw new Error(`font download failed: ${res.status}`);
    await fs.writeFile(TTF, Buffer.from(await res.arrayBuffer()));
  }
  const font = fontkit.openSync(TTF);
  const os2 = font["OS/2"];
  const data = {
    upm: font.unitsPerEm,
    xHeight: os2.xHeight,
    capHeight: os2.capHeight,
    lines: {},
  };
  for (const [key, { text, wght, space = {} }] of Object.entries(LINES)) {
    const inst = font.getVariation({ wght });
    // No ligatures: the i of "first" must keep its own dot, which the reel replaces.
    const run = inst.layout(text, { liga: false, kern: true });
    let x = 0;
    const glyphs = run.glyphs.map((g, i) => {
      const pos = run.positions[i];
      const b = g.bbox;
      const item = {
        c: text[i],
        x: r1(x + pos.xOffset),
        adv: r1(pos.xAdvance),
        contours: contours(g.path),
        bbox: [r1(b.minX), r1(-b.maxY), r1(b.maxX), r1(-b.minY)],
      };
      x += pos.xAdvance + (space[i] ?? 0);
      return item;
    });
    data.lines[key] = { text, wght, width: r1(x), glyphs };
  }
  const json = JSON.stringify(data);
  const html = await fs.readFile(HTML, "utf8");
  const re = /(\/\*GLYPHS\*\/)[\s\S]*?(\/\*END GLYPHS\*\/)/;
  if (!re.test(html)) throw new Error("GLYPHS markers not found in plan-view.html");
  await fs.writeFile(HTML, html.replace(re, `$1 ${json} $2`));
  // Keep the page in the repository's Prettier style, so the generated block passes format:check.
  const prettier = path.join(here, "..", "node_modules", ".bin", "prettier");
  if (existsSync(prettier)) spawnSync(prettier, ["--write", HTML], { stdio: "ignore" });
  console.log(
    `glyphs: ${Object.values(data.lines)
      .map((l) => `"${l.text}" ${l.glyphs.length} glyphs`)
      .join(", ")} (${(json.length / 1024).toFixed(1)} KB)`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
