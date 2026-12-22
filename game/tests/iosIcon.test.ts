// The iPhone and iPad app icon: Apple wants one PNG of 1024 x 1024, no transparency, square corners, sRGB.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';
import { iconProblems, pngProblems } from '../tools/check_ios_icon.ts';

/** A PNG of one color (and, where asked, another color in the corners), to try the check on. */
function png(size: number, alpha: boolean, rgb: number[], opts: { srgb?: boolean; corner?: number[] } = {}): Uint8Array {
  const n = alpha ? 4 : 3, row = Buffer.alloc(1 + size * n), edge = Buffer.alloc(1 + size * n);
  for (let x = 0; x < size; x++) for (let i = 0; i < n; i++) {
    row[1 + x * n + i] = i < 3 ? rgb[i] : 255;
    edge[1 + x * n + i] = i < 3 ? (opts.corner && (x < 8 || x >= size - 8) ? opts.corner[i] : rgb[i]) : 255;
  }
  const rows: Buffer[] = []; for (let y = 0; y < size; y++) rows.push(y < 8 || y >= size - 8 ? edge : row);
  const chunk = (name: string, body: Buffer) => { const head = Buffer.alloc(8), tail = Buffer.alloc(4); head.writeUInt32BE(body.length, 0); head.write(name, 4, 'latin1'); tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0); return Buffer.concat([head, body, tail]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), ...(opts.srgb === false ? [] : [chunk('sRGB', Buffer.from([0]))]), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

test('iPhone app icon: the one in the project is 1024 x 1024, without transparency, with square corners, sRGB, and the project asks for it', () => {
  assert.deepEqual(iconProblems(), []);
});

test('iPhone app icon: the check names what is wrong with a picture', () => {
  const pink = [243, 138, 153];
  assert.deepEqual(pngProblems(png(1024, false, pink)), []);
  assert.match(pngProblems(png(512, false, pink)).join(), /512 x 512, not 1024 x 1024/);
  assert.match(pngProblems(png(1024, true, pink)).join(), /alpha channel/);
  assert.match(pngProblems(png(1024, false, pink, { srgb: false })).join(), /not marked as sRGB/);
  assert.match(pngProblems(png(1024, false, pink, { corner: [255, 255, 255] })).join(), /corner is plain white or black/);
  assert.match(pngProblems(png(1024, false, pink, { corner: [0, 0, 0] })).join(), /corner is plain white or black/);
  assert.deepEqual(pngProblems(png(1024, false, [255, 255, 255], { corner: pink })), []);
  assert.deepEqual(pngProblems(new Uint8Array(40)), ['it is not a PNG file']);
});
