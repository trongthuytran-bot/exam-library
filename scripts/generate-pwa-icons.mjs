/**
 * Generates crisp anti-aliased PNG icons for PWA & iOS Safari with zero external dependencies.
 * Outputs:
 *  - public/icons/icon-192.png (192x192, purpose: any)
 *  - public/icons/icon-512.png (512x512, purpose: any)
 *  - public/icons/icon-maskable-512.png (512x512, purpose: maskable with safe-zone padding)
 *  - public/apple-touch-icon.png (180x180, solid background for iOS Safari)
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function blendOver(dst, r, g, b, a) {
  const inv = 1 - a;
  dst[0] = r * a + dst[0] * inv;
  dst[1] = g * a + dst[1] * inv;
  dst[2] = b * a + dst[2] * inv;
  dst[3] = a + dst[3] * inv;
}

function sampleIcon(u, v, { roundedBg, contentScale }) {
  // Coordinates normalized in 0..512 space
  const x = u * 512;
  const y = v * 512;
  const pixel = [0, 0, 0, 0];

  // Background gradient (#0284c7 -> #0369a1)
  const t = Math.max(0, Math.min(1, (u + v) * 0.5));
  const bgR = 2 + (3 - 2) * t;
  const bgG = 132 + (105 - 132) * t;
  const bgB = 199 + (161 - 199) * t;

  if (roundedBg) {
    const dBg = sdRoundedRect(x, y, 256, 256, 256, 256, 112);
    const aBg = Math.max(0, Math.min(1, 0.5 - dBg * 0.6));
    if (aBg > 0) blendOver(pixel, bgR, bgG, bgB, aBg);
  } else {
    blendOver(pixel, bgR, bgG, bgB, 1);
  }

  // Transform into inner artwork coordinate space (centered at 256, 256)
  const gx = (x - 256) / contentScale + 256;
  const gy = (y - 256) / contentScale + 256;

  // Left page of open notebook (#ffffff)
  const dLeftPage = sdRoundedRect(gx, gy, 182, 236, 74, 108, 22);
  const aLeft = Math.max(0, Math.min(1, 0.5 - dLeftPage * 0.8));
  if (aLeft > 0) blendOver(pixel, 255, 255, 255, aLeft);

  // Right page of open notebook (#e0f2fe)
  const dRightPage = sdRoundedRect(gx, gy, 330, 236, 74, 108, 22);
  const aRight = Math.max(0, Math.min(1, 0.5 - dRightPage * 0.8));
  if (aRight > 0) blendOver(pixel, 224, 242, 254, aRight);

  // Spine divider shadow
  const dSpine = sdRoundedRect(gx, gy, 256, 236, 4, 104, 3);
  const aSpine = Math.max(0, Math.min(1, 0.5 - dSpine * 0.8)) * 0.24;
  if (aSpine > 0) blendOver(pixel, 3, 105, 161, aSpine);

  // Notebook lines on left page
  const lines = [
    { cx: 181, cy: 178, hw: 44, col: [186, 230, 253] },
    { cx: 181, cy: 214, hw: 44, col: [186, 230, 253] },
    { cx: 169, cy: 250, hw: 32, col: [125, 211, 252] },
    { cx: 176, cy: 286, hw: 39, col: [186, 230, 253] },
  ];
  for (const ln of lines) {
    const dLine = sdRoundedRect(gx, gy, ln.cx, ln.cy, ln.hw, 8, 7);
    const aLine = Math.max(0, Math.min(1, 0.5 - dLine * 0.8));
    if (aLine > 0) blendOver(pixel, ln.col[0], ln.col[1], ln.col[2], aLine);
  }

  // Emerald verification badge on right page (#10b981)
  const dBadge = Math.hypot(gx - 332, gy - 236) - 52;
  const aBadge = Math.max(0, Math.min(1, 0.5 - dBadge * 0.8));
  if (aBadge > 0) blendOver(pixel, 16, 185, 129, aBadge);

  // White checkmark inside badge
  const dCheck1 = sdSegment(gx, gy, 306, 236, 324, 254) - 8.5;
  const dCheck2 = sdSegment(gx, gy, 324, 254, 360, 216) - 8.5;
  const dCheck = Math.min(dCheck1, dCheck2);
  const aCheck = Math.max(0, Math.min(1, 0.5 - dCheck * 0.8));
  if (aCheck > 0) blendOver(pixel, 255, 255, 255, aCheck);

  // Bottom bar accent (#ffffff 92%)
  const dBar = sdRoundedRect(gx, gy, 256, 404, 80, 11, 11);
  const aBar = Math.max(0, Math.min(1, 0.5 - dBar * 0.8)) * 0.92;
  if (aBar > 0) blendOver(pixel, 255, 255, 255, aBar);

  return pixel;
}

function renderIcon(size, opts) {
  const rgba = Buffer.alloc(size * size * 4);
  // 2x2 supersampling for crisp anti-aliased edges
  const offsets = [0.25, 0.75];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const oy of offsets) {
        for (const ox of offsets) {
          const p = sampleIcon((x + ox) / size, (y + oy) / size, opts);
          r += p[0];
          g += p[1];
          b += p[2];
          a += p[3];
        }
      }
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(r / 4);
      rgba[idx + 1] = Math.round(g / 4);
      rgba[idx + 2] = Math.round(b / 4);
      rgba[idx + 3] = Math.round((a / 4) * 255);
    }
  }
  return encodePng(size, size, rgba);
}

const iconsDir = path.join(ROOT, 'public', 'icons');
fs.mkdirSync(iconsDir, { recursive: true });

const targets = [
  {
    out: path.join(iconsDir, 'icon-192.png'),
    size: 192,
    opts: { roundedBg: true, contentScale: 0.98 },
  },
  {
    out: path.join(iconsDir, 'icon-512.png'),
    size: 512,
    opts: { roundedBg: true, contentScale: 0.98 },
  },
  {
    out: path.join(iconsDir, 'icon-maskable-512.png'),
    size: 512,
    opts: { roundedBg: false, contentScale: 0.76 },
  },
  {
    out: path.join(ROOT, 'public', 'apple-touch-icon.png'),
    size: 180,
    opts: { roundedBg: false, contentScale: 0.84 },
  },
];

for (const t of targets) {
  const png = renderIcon(t.size, t.opts);
  fs.writeFileSync(t.out, png);
  console.log(`Generated ${path.relative(ROOT, t.out)} (${t.size}x${t.size}, ${png.length} bytes)`);
}
