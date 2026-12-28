import { deflateSync } from 'node:zlib';

const SIZE = 25;
const SCALE = 6;
const QUIET_ZONE = 4;
const PIXEL_SIZE = (SIZE + QUIET_ZONE * 2) * SCALE;

export function ticketQrMatrix(value: string): boolean[][] {
  const bytes = new TextEncoder().encode(value);
  if (bytes.length > 32) throw new Error('Ticket reference is too long');
  const bits: number[] = [];
  const append = (n: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) bits.push((n >>> i) & 1);
  };
  append(4, 4);
  append(bytes.length, 8);
  for (const byte of bytes) append(byte, 8);
  append(0, Math.min(4, 272 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
  }
  for (let i = 0; data.length < 34; i++) data.push(i % 2 ? 0x11 : 0xec);
  const multiply = (a: number, b: number) => {
    let result = 0;
    for (; b; b >>>= 1) {
      if (b & 1) result ^= a;
      a <<= 1;
      if (a & 0x100) a ^= 0x11d;
    }
    return result;
  };
  let polynomial = [1];
  let root = 1;
  for (let i = 0; i < 10; i++) {
    const next = Array<number>(polynomial.length + 1).fill(0);
    polynomial.forEach((v, j) => {
      next[j] ^= v;
      next[j + 1] ^= multiply(v, root);
    });
    polynomial = next;
    root = multiply(root, 2);
  }
  const remainder = [...data, ...Array<number>(10).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = remainder[i];
    polynomial.forEach((v, j) => {
      remainder[i + j] ^= multiply(v, factor);
    });
  }
  const stream = [...data, ...remainder.slice(-10)].flatMap((v) =>
    Array.from({ length: 8 }, (_, i) => (v >>> (7 - i)) & 1),
  );
  const matrix = Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false));
  const fixed = Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false));
  const set = (x: number, y: number, dark: boolean) => {
    if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) {
      matrix[y][x] = dark;
      fixed[y][x] = true;
    }
  };
  for (let i = 0; i < SIZE; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [21, 3], [3, 21]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, distance !== 2 && distance !== 4);
      }
    }
  }
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      set(18 + dx, 18 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
  const format = 0x77c4;
  const bit = (i: number) => Boolean((format >>> i) & 1);
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(SIZE - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, SIZE - 15 + i, bit(i));
  set(8, SIZE - 8, true);
  let index = 0;
  let upward = true;
  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < SIZE; step++) {
      const y = upward ? SIZE - 1 - step : step;
      for (let x = right; x >= right - 1; x--) {
        if (!fixed[y][x]) matrix[y][x] = Boolean((stream[index++] ?? 0) ^ Number((x + y) % 2 === 0));
      }
    }
    upward = !upward;
  }
  return matrix;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

export function ticketQrPng(value: string): Buffer {
  const matrix = ticketQrMatrix(value);
  const stride = PIXEL_SIZE * 3 + 1;
  const raw = Buffer.alloc(stride * PIXEL_SIZE);
  for (let y = 0; y < PIXEL_SIZE; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0;
    const moduleY = Math.floor(y / SCALE) - QUIET_ZONE;
    for (let x = 0; x < PIXEL_SIZE; x++) {
      const moduleX = Math.floor(x / SCALE) - QUIET_ZONE;
      const dark = moduleX >= 0 && moduleY >= 0 && moduleX < SIZE && moduleY < SIZE && matrix[moduleY][moduleX];
      const offset = rowStart + 1 + x * 3;
      raw[offset] = dark ? 0 : 255;
      raw[offset + 1] = dark ? 0 : 255;
      raw[offset + 2] = dark ? 0 : 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(PIXEL_SIZE, 0);
  ihdr.writeUInt32BE(PIXEL_SIZE, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}
