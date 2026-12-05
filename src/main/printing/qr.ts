/**
 * QR CODE — pure TypeScript, no npm library.
 *
 * Product labels need a QR that a handheld scanner can read (AIM `]Q1…` is already stripped in
 * shared/barcode.ts). The same offline + CSP rules as EAN-13 apply: NO external image, NO webfont,
 * NO CDN — we draw modules as `<rect>`s in an inline SVG (printing/label.ts).
 *
 * Scope on purpose:
 *   - Byte mode only (any barcode string: digits, letters, mixed)
 *   - ECC level M (≈15% recovery — enough for a sticker that gets a bit scratched)
 *   - Versions 1–10 (up to ~271 bytes at V10/M — far more than an EAN-13 or SKU)
 *
 * Mask 0 is used. For short barcode payloads the ISO penalty difference between masks is not worth
 * the code; scanners read all eight. If a future shop needs full mask optimisation, add it here —
 * do not pull in an npm QR package (same rule as EAN-13 in label.ts).
 */

export type QrEcc = 'L' | 'M' | 'Q' | 'H'

type VersionInfo = {
  version: number
  /** Total codewords in the symbol. */
  totalCodewords: number
  /** ECC codewords per block, and how the data is split into (count × data-per-block) groups. */
  ecPerBlock: number
  /** [number of blocks in group1, data codewords per block in group1, …group2…] */
  blocks: [number, number, number, number]
}

/** Byte-mode capacities and ECC layout for versions 1–10 at level M. */
const VERSIONS_M: VersionInfo[] = [
  { version: 1, totalCodewords: 26, ecPerBlock: 10, blocks: [1, 16, 0, 0] },
  { version: 2, totalCodewords: 44, ecPerBlock: 16, blocks: [1, 28, 0, 0] },
  { version: 3, totalCodewords: 70, ecPerBlock: 26, blocks: [1, 44, 0, 0] },
  { version: 4, totalCodewords: 100, ecPerBlock: 18, blocks: [2, 32, 0, 0] },
  { version: 5, totalCodewords: 134, ecPerBlock: 24, blocks: [2, 43, 0, 0] },
  { version: 6, totalCodewords: 172, ecPerBlock: 16, blocks: [4, 27, 0, 0] },
  { version: 7, totalCodewords: 196, ecPerBlock: 18, blocks: [4, 31, 0, 0] },
  { version: 8, totalCodewords: 242, ecPerBlock: 22, blocks: [2, 38, 2, 19] },
  { version: 9, totalCodewords: 292, ecPerBlock: 22, blocks: [3, 36, 2, 20] },
  { version: 10, totalCodewords: 346, ecPerBlock: 26, blocks: [4, 30, 1, 22] }
]

/** Alignment pattern centres per version (ISO Table E.1). Version 1 has none. */
const ALIGNMENT: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50]
}

/** Format bits for ECC=M and mask=0..7 (ISO Table C.1), already including BCH. */
const FORMAT_M: number[] = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0
]

// ── GF(256) for Reed–Solomon ─────────────────────────────────────────────────

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
;(() => {
  let x = 1
  for (let i = 0; i < 255; i++) {
    EXP[i] = x
    LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]!
})()

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return EXP[LOG[a]! + LOG[b]!]!
}

function polyMul(p: number[], q: number[]): number[] {
  const out = new Array<number>(p.length + q.length - 1).fill(0)
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < q.length; j++) {
      out[i + j] = (out[i + j]! ^ gfMul(p[i]!, q[j]!)) & 0xff
    }
  }
  return out
}

function rsGenerator(ecCount: number): number[] {
  let poly = [1]
  for (let i = 0; i < ecCount; i++) {
    poly = polyMul(poly, [1, EXP[i]!])
  }
  return poly
}

function rsEncode(data: number[], ecCount: number): number[] {
  const gen = rsGenerator(ecCount)
  const res = data.concat(new Array<number>(ecCount).fill(0))
  for (let i = 0; i < data.length; i++) {
    const coef = res[i]!
    if (coef === 0) continue
    for (let j = 0; j < gen.length; j++) {
      res[i + j] = (res[i + j]! ^ gfMul(gen[j]!, coef)) & 0xff
    }
  }
  return res.slice(data.length)
}

// ── Bit buffer ───────────────────────────────────────────────────────────────

class BitBuffer {
  bits: number[] = []

  put(value: number, length: number): void {
    for (let i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1)
  }

  toBytes(totalCodewords: number): number[] {
    const out = new Array<number>(totalCodewords).fill(0)
    for (let i = 0; i < this.bits.length; i++) {
      if (!this.bits[i]) continue
      const idx = i >>> 3
      out[idx] = (out[idx] ?? 0) | (0x80 >>> (i & 7))
    }
    return out
  }
}

function utf8Bytes(text: string): number[] {
  return Array.from(new TextEncoder().encode(text))
}

function pickVersion(byteLen: number): VersionInfo {
  for (const info of VERSIONS_M) {
    const dataCapacity =
      info.blocks[0] * info.blocks[1] + info.blocks[2] * info.blocks[3]
    // Mode indicator (4) + length (8 for V1-9, 16 for V10+) + data + terminator ≤ capacity*8
    const lengthBits = info.version >= 10 ? 16 : 8
    const needed = 4 + lengthBits + byteLen * 8 + 4
    if (needed <= dataCapacity * 8) return info
  }
  throw new Error(`QR payload too long for versions 1–10 (${byteLen} bytes)`)
}

function buildDataCodewords(bytes: number[], info: VersionInfo): number[] {
  const dataCapacity =
    info.blocks[0] * info.blocks[1] + info.blocks[2] * info.blocks[3]
  const buf = new BitBuffer()
  buf.put(0b0100, 4) // byte mode
  buf.put(bytes.length, info.version >= 10 ? 16 : 8)
  for (const b of bytes) buf.put(b, 8)
  // Terminator (up to 4 zero bits)
  const capacityBits = dataCapacity * 8
  const term = Math.min(4, capacityBits - buf.bits.length)
  if (term > 0) buf.put(0, term)
  // Pad to byte boundary
  while (buf.bits.length % 8 !== 0) buf.bits.push(0)
  // Pad bytes 0xEC / 0x11
  const padBytes = dataCapacity - buf.bits.length / 8
  for (let i = 0; i < padBytes; i++) buf.put(i % 2 === 0 ? 0xec : 0x11, 8)

  const data = buf.toBytes(dataCapacity)

  // Split into blocks, attach ECC, interleave.
  const blocks: { data: number[]; ecc: number[] }[] = []
  let offset = 0
  const groups: Array<[number, number]> = [
    [info.blocks[0], info.blocks[1]],
    [info.blocks[2], info.blocks[3]]
  ]
  for (const [count, dataPer] of groups) {
    for (let b = 0; b < count; b++) {
      const slice = data.slice(offset, offset + dataPer)
      offset += dataPer
      blocks.push({ data: slice, ecc: rsEncode(slice, info.ecPerBlock) })
    }
  }

  const out: number[] = []
  const maxData = Math.max(...blocks.map((b) => b.data.length))
  for (let i = 0; i < maxData; i++) {
    for (const block of blocks) {
      if (i < block.data.length) out.push(block.data[i]!)
    }
  }
  for (let i = 0; i < info.ecPerBlock; i++) {
    for (const block of blocks) out.push(block.ecc[i]!)
  }
  return out
}

// ── Matrix ───────────────────────────────────────────────────────────────────

type Cell = 0 | 1 | null // null = empty (for data fill)

function sizeOf(version: number): number {
  return 17 + 4 * version
}

function placeFinders(mat: Cell[][], size: number): void {
  const draw = (row: number, col: number): void => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = row + r
        const cc = col + c
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue
        const inFinder = r >= 0 && r <= 6 && c >= 0 && c <= 6
        const dark =
          inFinder &&
          (r === 0 ||
            r === 6 ||
            c === 0 ||
            c === 6 ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4))
        mat[rr]![cc] = dark ? 1 : 0
      }
    }
  }
  draw(0, 0)
  draw(0, size - 7)
  draw(size - 7, 0)
}

function placeTiming(mat: Cell[][], size: number): void {
  for (let i = 8; i < size - 8; i++) {
    const bit: Cell = i % 2 === 0 ? 1 : 0
    if (mat[6]![i] === null) mat[6]![i] = bit
    if (mat[i]![6] === null) mat[i]![6] = bit
  }
}

function placeAlignments(mat: Cell[][], version: number): void {
  const pos = ALIGNMENT[version] ?? []
  for (const r of pos) {
    for (const c of pos) {
      // Skip if overlaps a finder.
      if (
        (r < 9 && c < 9) ||
        (r < 9 && c > sizeOf(version) - 10) ||
        (r > sizeOf(version) - 10 && c < 9)
      ) {
        continue
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark =
            Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0)
          mat[r + dr]![c + dc] = dark ? 1 : 0
        }
      }
    }
  }
}

function placeFormat(mat: Cell[][], size: number, mask: number): void {
  const bits = FORMAT_M[mask]!
  const set = (r: number, c: number, bit: number): void => {
    mat[r]![c] = bit ? 1 : 0
  }
  for (let i = 0; i < 15; i++) {
    const bit = (bits >> (14 - i)) & 1
    // Horizontal near top-left finder + vertical copy near bottom-left / top-right.
    if (i < 6) set(i, 8, bit)
    else if (i < 8) set(i + 1, 8, bit)
    else set(size - 15 + i, 8, bit)

    if (i < 8) set(8, size - 1 - i, bit)
    else if (i < 9) set(8, 15 - i, bit)
    else set(8, 14 - i, bit)
  }
  mat[size - 8]![8] = 1 // dark module
}

function maskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0
    case 1:
      return r % 2 === 0
    case 2:
      return c % 3 === 0
    case 3:
      return (r + c) % 3 === 0
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  }
}

function placeData(mat: Cell[][], size: number, codewords: number[], mask: number): void {
  const bits: number[] = []
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) bits.push((cw >> i) & 1)
  }
  let bi = 0
  let upward = true
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col = 5 // skip timing column
    for (let i = 0; i < size; i++) {
      const row = upward ? size - 1 - i : i
      for (const c of [col, col - 1]) {
        if (mat[row]![c] !== null) continue
        const bit = bi < bits.length ? bits[bi]! : 0
        bi++
        mat[row]![c] = (bit ^ (maskBit(mask, row, c) ? 1 : 0)) as 0 | 1
      }
    }
    upward = !upward
  }
}

/**
 * Encode `text` as a QR module matrix (true = dark). Throws if the payload will not fit versions 1–10.
 */
export function encodeQrModules(text: string, _ecc: QrEcc = 'M'): boolean[][] {
  const bytes = utf8Bytes(text)
  const info = pickVersion(bytes.length)
  const codewords = buildDataCodewords(bytes, info)
  const size = sizeOf(info.version)
  const mat: Cell[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  )

  placeFinders(mat, size)
  placeAlignments(mat, info.version)
  placeTiming(mat, size)
  // Reserve format areas (set to light for now; rewritten after data).
  for (let i = 0; i < 9; i++) {
    if (mat[8]![i] === null) mat[8]![i] = 0
    if (mat[i]![8] === null) mat[i]![8] = 0
  }
  for (let i = 0; i < 8; i++) {
    if (mat[8]![size - 1 - i] === null) mat[8]![size - 1 - i] = 0
    if (mat[size - 1 - i]![8] === null) mat[size - 1 - i]![8] = 0
  }

  const mask = 0
  placeData(mat, size, codewords, mask)
  placeFormat(mat, size, mask)

  return mat.map((row) => row.map((c) => c === 1))
}

/**
 * Inline SVG of the QR. Quiet zone of 4 modules (ISO). Pure markup — no image, no font, no script.
 */
export function qrSvg(
  text: string,
  opts: { moduleSize?: number; quiet?: number; className?: string } = {}
): string {
  const modules = encodeQrModules(text)
  const n = modules.length
  const moduleSize = opts.moduleSize ?? 4
  const quiet = opts.quiet ?? 4
  const dim = (n + quiet * 2) * moduleSize
  const rects: string[] = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!modules[r]![c]) continue
      const x = (c + quiet) * moduleSize
      const y = (r + quiet) * moduleSize
      rects.push(`<rect x="${x}" y="${y}" width="${moduleSize}" height="${moduleSize}" />`)
    }
  }
  const cls = opts.className ? ` class="${opts.className}"` : ' class="qr"'
  return `<svg${cls} viewBox="0 0 ${dim} ${dim}" width="${dim}" height="${dim}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="QR ${escapeAttr(text)}">
  <rect width="${dim}" height="${dim}" fill="#fff" />
  <g fill="#000">${rects.join('')}</g>
</svg>`
}

function escapeAttr(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}
