// ============================================================================
// MATRÍCULA CLM 2027 — GENERADOR DE CÓDIGO QR SVG (CERO DEPENDENCIAS, OFFLINE)
// Estándar ISO/IEC 18004 Byte Mode, Nivel L, versiones 1..8 (hasta 152 bytes).
// ============================================================================
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

function rsGenerator(ecLen) {
  let poly = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecLen) {
  const gen = rsGenerator(ecLen);
  const msg = new Uint8Array(data.length + ecLen);
  msg.set(data);
  for (let i = 0; i < data.length; i++) {
    const factor = msg[i];
    if (factor !== 0) {
      for (let j = 1; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return msg.slice(data.length);
}

// [version, totalCodewords, ecPerBlock, blocks, alignCoords]
const VERSIONS = [
  null,
  [1, 26, 7, 1, []],
  [2, 44, 10, 1, [6, 18]],
  [3, 70, 15, 1, [6, 22]],
  [4, 100, 20, 1, [6, 26]],
  [5, 134, 26, 1, [6, 30]],
  [6, 172, 18, 2, [6, 34]],
  [7, 196, 20, 2, [6, 22, 38]],
  [8, 242, 24, 2, [6, 24, 42]],
];

function encodeUtf8Safe(text, maxBytes) {
  const encoder = new TextEncoder();
  const str = String(text || '');
  let bytes = encoder.encode(str);
  if (bytes.length <= maxBytes) return bytes;
  // Truncar por carácter (code point) para evitar secuencias UTF-8 incompletas
  const chars = Array.from(str);
  while (chars.length > 0) {
    chars.pop();
    bytes = encoder.encode(chars.join(''));
    if (bytes.length <= maxBytes) return bytes;
  }
  return new Uint8Array(0);
}

function encodeBytes(text) {
  const maxVer = VERSIONS[VERSIONS.length - 1];
  const maxDataCap = maxVer[1] - maxVer[2] * maxVer[3];
  const utf8 = encodeUtf8Safe(text, Math.max(0, maxDataCap - 2));
  let ver = 1;
  while (ver < VERSIONS.length) {
    const [, total, ecPer, blocks] = VERSIONS[ver];
    const dataCap = total - ecPer * blocks;
    if (utf8.length + 2 <= dataCap) break;
    ver++;
  }
  if (ver >= VERSIONS.length) ver = VERSIONS.length - 1;

  const [, total, ecPer, blocks] = VERSIONS[ver];
  const dataCap = total - ecPer * blocks;
  const payload = utf8.length + 2 <= dataCap ? utf8 : encodeUtf8Safe(text, Math.max(0, dataCap - 2));

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);
  for (let i = 0; i < 4 && bits.length < dataCap * 8; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    dataBytes.push(v);
  }
  let padToggle = 0;
  while (dataBytes.length < dataCap) {
    dataBytes.push(padToggle++ % 2 === 0 ? 0xec : 0x11);
  }

  const blockSize = Math.floor(dataCap / blocks);
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < blocks; b++) {
    const len = blockSize + (b >= blocks - (dataCap % blocks) ? 1 : 0);
    const slice = new Uint8Array(dataBytes.slice(offset, offset + len));
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, ecPer));
  }

  const codewords = [];
  const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) codewords.push(blk[i]);
  }
  for (let i = 0; i < ecPer; i++) {
    for (const blk of ecBlocks) codewords.push(blk[i]);
  }

  return { ver, codewords };
}

function buildMatrix(text) {
  const { ver, codewords } = encodeBytes(text);
  const size = ver * 4 + 17;
  const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setMod = (r, c, val, isFunc = false) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    mat[r][c] = val ? 1 : 0;
    if (isFunc) reserved[r][c] = 1;
  };

  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const on =
          (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) ||
          (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6)) ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
        setMod(r, c, on, true);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setMod(6, i, i % 2 === 0, true);
    setMod(i, 6, i % 2 === 0, true);
  }

  // Alignment patterns
  const aligns = VERSIONS[ver][4];
  for (const r of aligns) {
    for (const c of aligns) {
      if (reserved[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const on = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setMod(r + dr, c + dc, on, true);
        }
      }
    }
  }

  // Reserve format info + dark module
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8][i] = 1;
    reserved[i][8] = 1;
  }
  setMod(size - 8, 8, 1, true);

  // Version info for ver >= 7
  if (ver >= 7) {
    let vBits = ver << 12;
    for (let i = 0; i < 6; i++) if (vBits & (1 << (17 - i))) vBits ^= 0x1f25 << (5 - i);
    const full = (ver << 12) | vBits;
    for (let i = 0; i < 18; i++) {
      const bit = (full >> i) & 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setMod(a, b, bit, true);
      setMod(b, a, bit, true);
    }
  }

  // Place data bits with mask 0 ((r + c) % 2 === 0)
  let bitIdx = 0;
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) {
      const row = up ? size - 1 - i : i;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (reserved[row][c]) continue;
        const cwIdx = bitIdx >> 3;
        const bit = cwIdx < codewords.length ? ((codewords[cwIdx] >> (7 - (bitIdx & 7))) & 1) : 0;
        bitIdx++;
        const masked = ((row + c) % 2 === 0) ? (bit ^ 1) : bit;
        mat[row][c] = masked;
      }
    }
    up = !up;
  }

  // Format bits for Error Level L (01) + Mask 0 (000) => 01000 => BCH + XOR 0x5412 = 0x77c4
  const fmt = 0x77c4;
  const fBits = i => (fmt >> i) & 1;
  for (let i = 0; i <= 5; i++) mat[8][i] = fBits(14 - i);
  mat[8][7] = fBits(8);
  mat[8][8] = fBits(7);
  mat[7][8] = fBits(6);
  for (let i = 9; i < 15; i++) mat[14 - i][8] = fBits(14 - i);
  for (let i = 0; i < 8; i++) mat[8][size - 1 - i] = fBits(i);
  for (let i = 8; i < 15; i++) mat[size - 15 + i][8] = fBits(i);

  return mat;
}

export function generateQrSvg(text, pxSize = 108) {
  const mat = buildMatrix(text);
  const n = mat.length;
  const quiet = 4;
  const total = n + quiet * 2;
  let d = '';
  for (let r = 0; r < n; r++) {
    let runStart = -1;
    for (let c = 0; c <= n; c++) {
      const dark = c < n && mat[r][c] === 1;
      if (dark && runStart === -1) {
        runStart = c;
      } else if (!dark && runStart !== -1) {
        const len = c - runStart;
        d += `M${runStart + quiet},${r + quiet}h${len}v1h-${len}z`;
        runStart = -1;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${pxSize}" height="${pxSize}" shape-rendering="crispEdges" style="display:block;max-width:none;" role="img" aria-label="Código QR de verificación"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${d}" fill="#000000"/></svg>`;
}

if (typeof window !== 'undefined') {
  window.CLMQr = { generateQrSvg };
}
