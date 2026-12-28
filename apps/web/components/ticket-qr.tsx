// QR version 2, byte mode, error correction L, mask 0.
function ticketMatrix(value: string): boolean[][] {
  const bytes = new TextEncoder().encode(value);
  if (bytes.length > 32) throw new Error("Ticket reference is too long");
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
  for (let i = 0; i < bits.length; i += 8)
    data.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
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
  const size = 25;
  const matrix = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );
  const fixed = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );
  const set = (x: number, y: number, dark: boolean) => {
    if (x >= 0 && y >= 0 && x < size && y < size) {
      matrix[y][x] = dark;
      fixed[y][x] = true;
    }
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [21, 3],
    [3, 21],
  ]) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, distance !== 2 && distance !== 4);
      }
  }
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      set(18 + dx, 18 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  const format = 0x77c4;
  const bit = (i: number) => Boolean((format >>> i) & 1);
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
  set(8, size - 8, true);
  let index = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const y = upward ? size - 1 - step : step;
      for (let x = right; x >= right - 1; x--) {
        if (!fixed[y][x])
          matrix[y][x] = Boolean(
            (stream[index++] ?? 0) ^ Number((x + y) % 2 === 0),
          );
      }
    }
    upward = !upward;
  }
  return matrix;
}

export function TicketQr({ reference }: { reference: string }) {
  const matrix = ticketMatrix(reference);
  const path = matrix
    .flatMap((row, y) =>
      row.flatMap((dark, x) => (dark ? [`M${x + 4},${y + 4}h1v1h-1z`] : [])),
    )
    .join("");
  return (
    <svg
      role="img"
      aria-label="Ticket QR code"
      viewBox="0 0 33 33"
      width="198"
      height="198"
      shapeRendering="crispEdges"
    >
      <rect width="33" height="33" fill="white" />
      <path d={path} fill="black" />
    </svg>
  );
}
