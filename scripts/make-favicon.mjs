// Generate app/favicon.ico (PNG-in-ICO 32x32) + app/apple-icon.png (180x180).
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const BRAND = [0x63, 0x66, 0xf1];
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; }
function crc32(buf) { let crc = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) crc = crcTable[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8); return (crc ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0); const t = Buffer.from(type, 'ascii'); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])) >>> 0, 0); return Buffer.concat([len, t, data, crc]); }

function renderPng(size) {
  const px = Buffer.alloc(size * size * 4);
  const c = (size - 1) / 2, scale = size / 32;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    px[i] = BRAND[0]; px[i + 1] = BRAND[1]; px[i + 2] = BRAND[2]; px[i + 3] = 255;
    const dx = x - c, dy = y - c, adx = Math.abs(dx), ady = Math.abs(dy);
    const star = adx + ady <= 10 * scale && (adx <= 4.5 * scale || ady <= 4.5 * scale);
    if (star) { px[i] = 255; px[i + 1] = 255; px[i + 2] = 255; px[i + 3] = 255; }
  }
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// ICO 32x32
const png32 = renderPng(32);
const icoHeader = Buffer.alloc(6); icoHeader.writeUInt16LE(0, 0); icoHeader.writeUInt16LE(1, 2); icoHeader.writeUInt16LE(1, 4);
const entry = Buffer.alloc(16); entry[0] = 32; entry[1] = 32; entry.writeUInt16LE(1, 4); entry.writeUInt16LE(32, 6); entry.writeUInt32LE(png32.length, 8); entry.writeUInt32LE(22, 12);
writeFileSync(new URL('../app/favicon.ico', import.meta.url), Buffer.concat([icoHeader, entry, png32]));

// Apple touch icon 180x180
writeFileSync(new URL('../app/apple-icon.png', import.meta.url), renderPng(180));
console.log('wrote app/favicon.ico + app/apple-icon.png');
