// Makes an .mp4 file (H.264 picture, no sound) from what the browser's encoder gave: usage  node mux.mjs <name without ending> <out.mp4>
import { readFileSync, writeFileSync } from 'node:fs';
const [name, out] = process.argv.slice(2);
const info = JSON.parse(readFileSync(name + '.json', 'utf8')), data = readFileSync(name + '.bin');
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; }, u16 = n => { const b = Buffer.alloc(2); b.writeUInt16BE(n & 0xffff); return b; }, z = n => Buffer.alloc(n), str = s => Buffer.from(s, 'latin1');
const box = (type, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([u32(body.length + 8), str(type), body]); };
const full = (type, version, flags, ...parts) => box(type, Buffer.from([version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255]), ...parts);
const N = info.sizes.length, total = info.sizes.reduce((a, b) => a + b, 0);
if (total !== data.length) throw new Error(`sizes say ${total} bytes, the file has ${data.length}`);
if (N !== info.n) console.log(`note: ${info.n} frames went in, ${N} came out`);
if (!info.ts.every((t, i) => i === 0 || t > info.ts[i - 1])) throw new Error('frames are not in showing order (B-frames): this simple writer cannot place them');
const TS = info.fps * 1000, delta = 1000, dur = N * delta, movieDur = Math.round(N * 1000 / info.fps);
const matrix = Buffer.concat([u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000)]);
const avcC = box('avcC', Buffer.from(info.desc, 'base64'));
// how the colours were turned into video, so players turn them back the same way
const P = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 }, T = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13, linear: 8 }, M = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };
const sp = info.space ?? {}, colr = box('colr', str('nclx'), u16(P[sp.primaries] ?? 1), u16(T[sp.transfer] ?? 1), u16(M[sp.matrix] ?? 1), Buffer.from([sp.fullRange ? 0x80 : 0]));
const name32 = Buffer.alloc(32); name32.write('\u0005H.264', 'latin1');
const avc1 = box('avc1', z(6), u16(1), z(16), u16(info.w), u16(info.h), u32(0x480000), u32(0x480000), z(4), u16(1), name32, u16(0x18), u16(0xffff), avcC, colr, box('pasp', u32(1), u32(1)));
const keys = info.keys.map((k, i) => k ? i + 1 : 0).filter(Boolean);
const stbl = off => box('stbl',
  full('stsd', 0, 0, u32(1), avc1),
  full('stts', 0, 0, u32(1), u32(N), u32(delta)),
  full('stss', 0, 0, u32(keys.length), ...keys.map(u32)),
  full('stsc', 0, 0, u32(1), u32(1), u32(N), u32(1)),
  full('stsz', 0, 0, u32(0), u32(N), ...info.sizes.map(u32)),
  full('stco', 0, 0, u32(1), u32(off)));
const moov = off => box('moov',
  full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(movieDur), u32(0x10000), u16(0x100), z(10), matrix, z(24), u32(2)),
  box('trak',
    full('tkhd', 0, 3, u32(0), u32(0), u32(1), z(4), u32(movieDur), z(8), u16(0), u16(0), u16(0), z(2), matrix, u32(info.w << 16), u32(info.h << 16)),
    box('mdia',
      full('mdhd', 0, 0, u32(0), u32(0), u32(TS), u32(dur), u16(0x55c4), u16(0)),
      full('hdlr', 0, 0, u32(0), str('vide'), z(12), str('VideoHandler\0')),
      box('minf', full('vmhd', 0, 1, u16(0), z(6)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl(off)))));
const ftyp = box('ftyp', str('isom'), u32(0x200), str('isom'), str('iso2'), str('avc1'), str('mp41'));
const head = ftyp.length + moov(0).length + 8;
writeFileSync(out, Buffer.concat([ftyp, moov(head), u32(data.length + 8), str('mdat'), data]));
console.log(`${out}: ${N} frames, ${info.w}x${info.h}, ${info.fps} fps, ${(movieDur / 1000).toFixed(2)} s, ${((data.length + head) / 1048576).toFixed(1)} MB, ${keys.length} key frames, colours ${JSON.stringify(sp)}`);
