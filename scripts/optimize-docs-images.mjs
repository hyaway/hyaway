// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Docs Image Optimizer
 *
 * Converts PNG/JPEG screenshots in docs/images/feature-guide/ to
 * full-range sRGB AVIF 4:4:4 (CRF 20) with metadata stripped.
 *
 * Usage: pnpm docs:optimize-images
 * Requires: ffmpeg with libaom-av1 on PATH
 */

import { spawnSync } from "node:child_process";
import { readdirSync, statSync, unlinkSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const imagesDir = resolve(__dirname, "..", "docs", "images", "feature-guide");
const SOURCE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg"]);
const CRF = "20";

function checkFfmpeg() {
  const result = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" });
  if (result.error || result.status !== 0) {
    console.error(
      "Error: ffmpeg is required on PATH to convert docs screenshots to AVIF.",
    );
    process.exit(1);
  }
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const entries = readdirSync(imagesDir, { withFileTypes: true }).filter(
  (entry) =>
    entry.isFile() && SOURCE_EXTENSIONS.has(extname(entry.name).toLowerCase()),
);

if (entries.length === 0) {
  console.log("No PNG/JPEG images to convert in docs/images/feature-guide/.");
  process.exit(0);
}

checkFfmpeg();

let totalBefore = 0;
let totalAfter = 0;

for (const entry of entries) {
  const srcPath = join(imagesDir, entry.name);
  const outName = `${entry.name.slice(0, -extname(entry.name).length)}.avif`;
  const outPath = join(imagesDir, outName);
  const beforeBytes = statSync(srcPath).size;

  const result = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-i",
      srcPath,
      "-map_metadata",
      "-1",
      "-c:v",
      "libaom-av1",
      "-still-picture",
      "1",
      "-crf",
      CRF,
      "-cpu-used",
      "4",
      "-pix_fmt",
      "yuv444p",
      "-vf",
      "scale=in_range=full:out_range=full:out_color_matrix=bt709",
      "-color_range",
      "pc",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "iec61966-2-1",
      outPath,
    ],
    { stdio: "inherit" },
  );

  if (result.status !== 0) {
    console.error(`Failed to convert ${entry.name}`);
    process.exit(result.status ?? 1);
  }

  const afterBytes = statSync(outPath).size;
  if (afterBytes <= 0) {
    console.error(`Generated empty output for ${entry.name}`);
    process.exit(1);
  }

  unlinkSync(srcPath);
  totalBefore += beforeBytes;
  totalAfter += afterBytes;

  const savedPct = ((1 - afterBytes / beforeBytes) * 100).toFixed(1);
  console.log(
    `${entry.name} -> ${outName} (${formatKB(beforeBytes)} -> ${formatKB(afterBytes)}, -${savedPct}%)`,
  );
}

const totalSavedPct = ((1 - totalAfter / totalBefore) * 100).toFixed(1);
console.log(
  `\nConverted ${entries.length} ${entries.length === 1 ? "file" : "files"}: ${formatKB(totalBefore)} -> ${formatKB(totalAfter)} (-${totalSavedPct}%)`,
);
