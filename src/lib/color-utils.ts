// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Color utilities for contrast adjustment and accessibility.
 * Uses APCA (Advanced Perceptual Contrast Algorithm) for contrast calculations.
 */

type RGB = [number, number, number];

// Background colors for APCA contrast calculations
// Light: --popover oklch(0.965 0.003 260) = rgb(242, 243, 245) (base for light overlay chips/menus)
// Dark: --background oklch(0.145 0 0) = rgb(10, 10, 10)
const LIGHT_BG: RGB = [242, 243, 245];
const DARK_BG: RGB = [10, 10, 10];

// Badge background tint opacity over base background
const LIGHT_BADGE_BG_OPACITY = 0.14;
const DARK_BADGE_BG_OPACITY = 0.2;

// APCA minimum contrast (Lc) for body text
// Lc 60 is recommended for body text, 45 for large/bold text
const MIN_APCA_CONTRAST = 60;
const MIN_LIGHT_APCA_CONTRAST = 58;

// APCA constants
const APCA_NORM_BG = 0.56;
const APCA_NORM_TXT = 0.57;
const APCA_REV_BG = 0.65;
const APCA_REV_TXT = 0.62;
const APCA_SCALE = 1.14;
const APCA_CLAMP = 0.1;
const APCA_LO_OFFSET = 0.027;
const APCA_LO_CLIP = 0.1;

/**
 * Blend a foreground color with a background at a given opacity.
 * Simulates placing the foreground color at the given alpha over the background.
 */
function blendColors(fg: RGB, bg: RGB, alpha: number): RGB {
  return [
    Math.round(fg[0] * alpha + bg[0] * (1 - alpha)),
    Math.round(fg[1] * alpha + bg[1] * (1 - alpha)),
    Math.round(fg[2] * alpha + bg[2] * (1 - alpha)),
  ];
}

/**
 * Convert sRGB value (0-255) to APCA Y (luminance).
 * Uses piecewise sRGB transfer function with APCA coefficients.
 */
function srgbToY(rgb: RGB): number {
  // Linearize with piecewise sRGB transfer
  const coeffs = [0.2126729, 0.7151522, 0.072175];

  let Y = 0;
  for (let i = 0; i < 3; i++) {
    const c = rgb[i] / 255;
    // Piecewise linearization
    const lin = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    Y += lin * coeffs[i];
  }

  // Soft clamp for very dark colors
  return Y > 0.022 ? Y : Y + Math.pow(0.022 - Y, 1.414);
}

/**
 * Calculate APCA contrast (Lc) between text and background.
 * Returns a signed value: positive means dark text on light bg,
 * negative means light text on dark bg.
 * Target: |Lc| >= 60 for body text, >= 45 for large text.
 */
function getApcaContrast(textRgb: RGB, bgRgb: RGB): number {
  const Ytxt = srgbToY(textRgb);
  const Ybg = srgbToY(bgRgb);

  // Determine polarity and calculate contrast
  let Lc: number;

  if (Ybg > Ytxt) {
    // Dark text on light background (normal polarity)
    const SAPC =
      (Math.pow(Ybg, APCA_NORM_BG) - Math.pow(Ytxt, APCA_NORM_TXT)) *
      APCA_SCALE;
    Lc =
      SAPC < APCA_CLAMP
        ? 0
        : SAPC < APCA_LO_CLIP
          ? SAPC - SAPC * APCA_LO_OFFSET
          : SAPC - APCA_LO_OFFSET;
  } else {
    // Light text on dark background (reverse polarity)
    const SAPC =
      (Math.pow(Ybg, APCA_REV_BG) - Math.pow(Ytxt, APCA_REV_TXT)) * APCA_SCALE;
    Lc =
      SAPC > -APCA_CLAMP
        ? 0
        : SAPC > -APCA_LO_CLIP
          ? SAPC - SAPC * APCA_LO_OFFSET
          : SAPC + APCA_LO_OFFSET;
  }

  return Lc * 100;
}

/**
 * Convert RGB to linear RGB.
 */
function rgbToLinear(rgb: RGB): [number, number, number] {
  return rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
}

/**
 * Convert linear RGB to RGB.
 */
function linearToRgb(linear: [number, number, number]): RGB {
  return linear.map((c) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, v)) * 255);
  }) as RGB;
}

/**
 * Convert RGB to OKLCH.
 */
function rgbToOklch(rgb: RGB): [number, number, number] {
  const [r, g, b] = rgbToLinear(rgb);

  // Linear RGB to LMS
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  // LMS to Lab (cube root)
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  // Lab
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bVal = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  // Lab to LCH
  const C = Math.sqrt(a * a + bVal * bVal);
  const H = Math.atan2(bVal, a) * (180 / Math.PI);

  return [L, C, H < 0 ? H + 360 : H];
}

/**
 * Convert OKLCH to linear RGB (unclamped, for gamut checking).
 */
function oklchToLinearRgb(
  L: number,
  C: number,
  H: number,
): [number, number, number] {
  // LCH to Lab
  const hRad = (H * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);

  // Lab to LMS (cube)
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  // LMS to linear RGB
  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return [r, g, bl];
}

/**
 * Convert OKLCH to RGB.
 */
function oklchToRgb(L: number, C: number, H: number): RGB {
  return linearToRgb(oklchToLinearRgb(L, C, H));
}

function isInSrgbGamut(linear: [number, number, number]): boolean {
  return (
    linear[0] >= 0 &&
    linear[0] <= 1 &&
    linear[1] >= 0 &&
    linear[1] <= 1 &&
    linear[2] >= 0 &&
    linear[2] <= 1
  );
}

/**
 * Convert OKLCH to sRGB while preserving exact hue and lightness by reducing
 * chroma into the sRGB gamut instead of clipping individual RGB channels.
 */
function oklchToGamutRgb(L: number, C: number, H: number): RGB {
  const linear = oklchToLinearRgb(L, C, H);
  if (isInSrgbGamut(linear)) {
    return linearToRgb(linear);
  }

  let lo = 0;
  let hi = C;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    if (isInSrgbGamut(oklchToLinearRgb(L, mid, H))) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return linearToRgb(oklchToLinearRgb(L, lo, H));
}

/**
 * Adjust a color's lightness to meet APCA contrast requirements.
 * Preserves hue and chroma while adjusting lightness using OKLCH color space.
 * Accounts for the badge background tint over the base background.
 * Adjusts chroma to compensate for lightness changes while keeping light-mode
 * colors within the sRGB gamut to prevent hue shifts (e.g. amber -> maroon).
 */
function adjustColorForContrast(color: RGB, baseBackground: RGB): RGB {
  const bgY = srgbToY(baseBackground);
  const isDarkBg = bgY < 0.2; // APCA uses different threshold than WCAG
  const badgeOpacity = isDarkBg
    ? DARK_BADGE_BG_OPACITY
    : LIGHT_BADGE_BG_OPACITY;
  const minContrast = isDarkBg ? MIN_APCA_CONTRAST : MIN_LIGHT_APCA_CONTRAST;

  const [L, C, H] = rgbToOklch(color);

  if (!isDarkBg) {
    // Light theme: boost chroma for chromatic colors (preserving neutrals) while
    // staying inside the sRGB gamut so hues stay vivid instead of looking muddy.
    const vividC = C < 0.02 ? C : Math.min(0.35, C * 1.65);
    const vividCandidate = oklchToGamutRgb(L, vividC, H);
    const candidateBg = blendColors(
      vividCandidate,
      baseBackground,
      badgeOpacity,
    );
    if (Math.abs(getApcaContrast(vividCandidate, candidateBg)) >= minContrast) {
      return vividCandidate;
    }

    let minL = 0;
    let maxL = L;
    for (let i = 0; i < 20; i++) {
      const midL = (minL + maxL) / 2;
      const testColor = oklchToGamutRgb(midL, vividC, H);
      const testEffectiveBg = blendColors(
        testColor,
        baseBackground,
        badgeOpacity,
      );
      if (
        Math.abs(getApcaContrast(testColor, testEffectiveBg)) >= minContrast
      ) {
        minL = midL;
      } else {
        maxL = midL;
      }
    }

    return oklchToGamutRgb(minL, vividC, H);
  }

  // Calculate effective background: base background with badge tint overlaid
  const effectiveBackground = blendColors(color, baseBackground, badgeOpacity);
  const contrast = Math.abs(getApcaContrast(color, effectiveBackground));

  if (contrast >= minContrast) {
    return color;
  }

  // Binary search for the right lightness (dark bg: go lighter)
  let minL = L;
  let maxL = 1;

  for (let i = 0; i < 20; i++) {
    const midL = (minL + maxL) / 2;
    const testColor = oklchToRgb(midL, C, H);
    const testEffectiveBg = blendColors(
      testColor,
      baseBackground,
      badgeOpacity,
    );
    const testContrast = Math.abs(getApcaContrast(testColor, testEffectiveBg));

    if (testContrast >= minContrast) {
      maxL = midL; // Try to find a darker valid color (closer to original)
    } else {
      minL = midL; // Need to go lighter
    }
  }

  const finalL = minL;
  const lightnessShift = Math.abs(finalL - L);
  // Dark theme: reduce chroma slightly when going lighter to avoid oversaturation
  const adjustedC = C * Math.max(0.7, 1 - lightnessShift * 0.3);
  return oklchToRgb(finalL, adjustedC, H);
}

/**
 * Adjust an RGB color for accessible contrast based on theme.
 * Returns an RGB tuple adjusted for the background in the given theme.
 * Uses APCA contrast algorithm for better perceptual accuracy.
 */
export function adjustColorForTheme(rgb: RGB, theme: "light" | "dark"): RGB {
  const background = theme === "dark" ? DARK_BG : LIGHT_BG;
  return adjustColorForContrast(rgb, background);
}

/**
 * Convert RGB tuple to CSS rgb() string.
 */
export function rgbToString(rgb: RGB): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

/**
 * Adjust a hex color string for the current theme using APCA contrast.
 * Returns the original color if it is not a hex string.
 */
export function getThemeAdjustedColorFromHex(
  color: string | undefined,
  theme: "light" | "dark",
): string | undefined {
  if (!color) return undefined;

  const rgb = parseHexColor(color);
  if (!rgb) return color;

  return rgbToString(adjustColorForTheme(rgb, theme));
}

function parseHexColor(color: string): RGB | null {
  const normalized = color.trim();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(normalized);
  if (!match) return null;

  const hex = match[1];
  if (hex.length === 3) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    return [r, g, b];
  }

  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return [r, g, b];
}

// Base83 character set used by blurhash
const BASE83_CHARS =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~";

/**
 * Decode a base83 string to an integer.
 * Used for extracting the average color from a blurhash.
 */
function decode83(str: string): number {
  let value = 0;
  for (const char of str) {
    const index = BASE83_CHARS.indexOf(char);
    if (index === -1) return 0; // Invalid character
    value = value * 83 + index;
  }
  return value;
}

/**
 * Extract the average color from a blurhash string.
 * Characters 2-6 (0-indexed) encode the average color in base83.
 * @see https://github.com/woltapp/blurhash/blob/master/Algorithm.md
 */
export function getAverageColorFromBlurhash(
  blurhash: string | undefined,
): string | undefined {
  if (!blurhash || blurhash.length < 6) return undefined;

  try {
    // Characters 2-6 represent the average color
    const averageColorStr = blurhash.substring(2, 6);
    const averageColorInt = decode83(averageColorStr);

    // Extract RGB components (no alpha in blurhash)
    const r = (averageColorInt >> 16) & 0xff;
    const g = (averageColorInt >> 8) & 0xff;
    const b = averageColorInt & 0xff;

    return `rgb(${r}, ${g}, ${b})`;
  } catch {
    return undefined;
  }
}
