/**
 * Minimal, zero-dependency, ISO/IEC 18004 compliant QR Code SVG generator.
 * Supports Byte mode, Error Correction Level L, Versions 1–4 (up to 78 UTF-8 bytes),
 * which covers all local LAN URLs (e.g. http://192.168.1.100:8765) completely offline.
 */

import { QrCode } from "./vendor/nayuki-qrcode.js";

const VERSIONS = [
  null,
  { size: 21, dataBytes: 19, ecBytes: 7, align: [] },
  { size: 25, dataBytes: 34, ecBytes: 10, align: [6, 18] },
  { size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
  { size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] },
];

// GF(256) exp/log tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    for (let i = 0; i < ecCount - 1; i++) {
      rem[i] = rem[i + 1] ^ gfMul(gen[i + 1], factor);
    }
    rem[ecCount - 1] = gfMul(gen[ecCount], factor);
  }
  return rem;
}

function computeFormatBits(maskPattern) {
  // ECC Level L = 01 (2 bits) + maskPattern (3 bits)
  const data = (0b01 << 3) | (maskPattern & 0b111);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function encodeByteData(bytes, versionSpec) {
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8); // Char count (V1-V9)
  for (const b of bytes) pushBits(b, 8);

  const maxBits = versionSpec.dataBytes * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    codewords.push(val);
  }

  let padToggle = 0;
  while (codewords.length < versionSpec.dataBytes) {
    codewords.push(padToggle === 0 ? 0xec : 0x11);
    padToggle ^= 1;
  }

  const ecc = rsComputeEcc(codewords, versionSpec.ecBytes);
  return [...codewords, ...ecc];
}

function buildMatrix(text) {
  const bytes = new TextEncoder().encode(text);
  let version = -1;
  for (let v = 1; v < VERSIONS.length; v++) {
    // 4-bit mode + 8-bit length = 2 bytes overhead (worst case 1.5 bytes + 4-bit terminator)
    if (bytes.length <= VERSIONS[v].dataBytes - 2) {
      version = v;
      break;
    }
  }
  if (version === -1) {
    throw new Error("URL too long for compact QR encoder");
  }

  const spec = VERSIONS[version];
  const size = spec.size;
  const modules = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    modules[r][c] = dark ? 1 : 0;
    isFunc[r][c] = 1;
  };

  // Finder patterns + separators
  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (isBorder || isCore));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment pattern (for V2-V4, only (p, p) is free of finder overlap)
  if (spec.align.length === 2) {
    const center = spec.align[1];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        setFunc(center + dr, center + dc, dist !== 1);
      }
    }
  }

  // Dark module
  setFunc(4 * version + 9, 8, true);

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunc[8][i] = 1;
      isFunc[i][8] = 1;
    }
  }
  for (let i = size - 8; i < size; i++) {
    isFunc[8][i] = 1;
    isFunc[i][8] = 1;
  }

  // Place data bits in zigzag
  const allCodewords = encodeByteData(bytes, spec);
  let bitIndex = 0;
  const totalBits = allCodewords.length * 8;
  let upward = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (isFunc[r][c]) continue;
        let bit = 0;
        if (bitIndex < totalBits) {
          bit = (allCodewords[bitIndex >> 3] >> (7 - (bitIndex & 7))) & 1;
          bitIndex++;
        }
        // Apply mask pattern 0: (r + c) % 2 === 0
        if ((r + c) % 2 === 0) bit ^= 1;
        modules[r][c] = bit;
      }
    }
    upward = !upward;
  }

  // Write format info bits (ECC L, mask 0)
  const fmt = computeFormatBits(0);
  const fmtBit = (i) => (fmt >> i) & 1;
  // Around top-left
  for (let i = 0; i <= 5; i++) modules[8][i] = fmtBit(14 - i);
  modules[8][7] = fmtBit(8);
  modules[8][8] = fmtBit(7);
  modules[7][8] = fmtBit(6);
  for (let i = 0; i <= 5; i++) modules[5 - i][8] = fmtBit(5 - i);
  // Bottom-left & top-right
  for (let i = 0; i <= 6; i++) modules[size - 1 - i][8] = fmtBit(14 - i);
  for (let i = 0; i <= 7; i++) modules[8][size - 8 + i] = fmtBit(7 - i);

  return modules;
}

export function renderQrSvg(text, { quietZone = 3, darkColor = "#1e293b", lightColor = "#ffffff" } = {}) {
  const matrix = new TextEncoder().encode(text).length <= 78 ? buildMatrix(text) : null;
  const longCode = matrix ? null : QrCode.encodeText(text, QrCode.Ecc.MEDIUM);
  const size = matrix?.length ?? longCode.size;
  if (longCode) quietZone = Math.max(4, quietZone);
  const full = size + quietZone * 2;
  const rects = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix ? matrix[r][c] : longCode.getModule(c, r)) {
        rects.push(`<rect x="${c + quietZone}" y="${r + quietZone}" width="1" height="1"/>`);
      }
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" shape-rendering="crispEdges" role="img" aria-label="手机扫码访问二维码">` +
    `<rect width="${full}" height="${full}" fill="${lightColor}"/>` +
    `<g fill="${darkColor}">${rects.join("")}</g>` +
    `</svg>`
  );
}
