import { formatMoney } from '@shared/money'
import { htmlToPdfBuffer } from './printer'
import { qrSvg } from './qr'

/**
 * PEEL-AND-STICK LABEL SHEETS (and single labels for a Zebra roll).
 *
 * The shop generates in-store barcodes (services/barcode-gen.ts) for its loose goods, then prints
 * labels to stick on them. Each cell carries the item name, a scannable code (EAN-13 bars and/or a
 * QR drawn as SVG graphics), the human-readable digit string, and (optionally) the price.
 *
 * ── THE CODE IS DRAWN, NOT FETCHED ──────────────────────────────────────────────────────────────
 *
 * There is NO barcode/QR npm library and there will not be one: nothing is installed, CLAUDE.md
 * forbids adding external print assets, and a webfont/image/CDN cannot be reached at the till
 * anyway (offline + CSP). EAN-13 bars and QR modules are both pure TypeScript → inline `<svg>`
 * `<rect>`s. Digits underneath print in a SYSTEM font.
 *
 * A Zebra LP2824 (EPL2) has no native QR command — drawing the QR as graphics is how that printer
 * gets a scannable square. The same SVG works on A4 sheet stock through Chromium.
 *
 * ── LAYOUT MODES ───────────────────────────────────────────────────────────────────────────────
 *
 *   sheet (default)  A4 grid — `labels.perRow` cells across. Used when saving a PDF, or when no
 *                    label printer is configured.
 *   roll             One label per page, `@page` sized to the label. Used when printing silently
 *                    to a thermal label printer (`labels.printerName`).
 *
 * ── EVERY PRINT TRAP APPLIES (CLAUDE.md §5) ─────────────────────────────────────────────────────
 *
 *   NO box-shadow           Chromium prints a shadow as a grey block (trap #12). Borders only.
 *   NO external font/image  System font stack, no @font-face, no url(), no <img>. (trap #13)
 *   NO trailing blank page  Nothing sets a fixed body height; roll mode uses one page per label
 *                           with no trailing empty page. (trap #16)
 *
 * The HTML is a full document written to a temp file and rendered by print / printToPDF via
 * printing/printer.ts — NEVER loadURL('data:...'), which breaks on large HTML (trap #11).
 */

export type LabelCodeStyle = 'barcode' | 'qr' | 'both'
export type LabelLayoutMode = 'sheet' | 'roll'

export type LabelSpec = {
  name: string
  /** The code encoded in the bars / QR (usually a 13-digit EAN-13). */
  barcode: string
  /** Integer minor units. Omit to print no price. */
  price?: number | undefined
  /** The stock code, printed small. Optional. */
  sku?: string | undefined
}

export type LabelSheetOptions = {
  /** How many label cells across the page. From settings (`labels.perRow`). Ignored in roll mode. */
  perRow: number
  /** Label width in millimetres. From settings (`labels.widthMm`). */
  widthMm: number
  /** Label height in millimetres. From settings (`labels.heightMm`). */
  heightMm: number
  /** Print the price on the label. From settings (`labels.showPrice`). Default off — sample stickers omit it. */
  showPrice: boolean
  /** Currency symbol for the price, from Settings (`currency.symbol`). */
  currencySymbol: string
  /** What to draw on the sticker. From settings (`labels.codeStyle`). Default barcode-only. */
  codeStyle?: LabelCodeStyle
  /** sheet = A4 grid (PDF); roll = one label per page for a thermal printer. */
  layout?: LabelLayoutMode
  /** Shop name printed at the top of each sticker (Settings `shop.name`). */
  shopName?: string
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// EAN-13 ENCODING — the well-known tables, and the pure SVG generator
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/**
 * The L, G and R digit patterns. Each is 7 modules wide; a '1' is a bar, a '0' is a space.
 *
 * EAN-13 encodes 12 visible digits into bars. The FIRST digit is not drawn as bars at all — it is
 * encoded implicitly by the L/G parity pattern chosen for the six digits of the left half. The right
 * half is always R. These three tables and the parity table below are the whole of the standard.
 */
const L_CODES = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011'
]
const G_CODES = [
  '0100111', '0110011', '0011011', '0100001', '0011101',
  '0111001', '0000101', '0010001', '0001001', '0010111'
]
const R_CODES = [
  '1110010', '1100110', '1101100', '1000010', '1011100',
  '1001110', '1010000', '1000100', '1001000', '1110100'
]

/**
 * THE FIRST-DIGIT PARITY TABLE. The first digit chooses which of the six left-half digits are L and
 * which are G ('L' = left/odd parity, 'G' = even parity). The right half is always R.
 */
const FIRST_DIGIT_PARITY = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'
]

const GUARD = '101' // start and end
const CENTRE = '01010' // splits the two halves

/**
 * The 95-module bar string for a 13-digit EAN-13.
 *
 *   guard(3) + 6 left digits ×7 (42) + centre(5) + 6 right digits ×7 (42) + guard(3) = 95 modules.
 *
 * Requires exactly 13 digits — this is fed a code that already passed generation/validation, so a bad
 * input is a programmer error, and we let it throw rather than draw a wrong barcode.
 */
export function ean13Modules(code13: string): string {
  if (!/^\d{13}$/.test(code13)) {
    throw new Error(`ean13Modules expects 13 digits, got "${code13}"`)
  }

  const digits = code13.split('').map((d) => d.charCodeAt(0) - 48)
  const first = digits[0]!
  const parity = FIRST_DIGIT_PARITY[first]!

  let modules = GUARD
  // Left half — digits 2..7 (indices 1..6), each L or G per the parity pattern.
  for (let i = 0; i < 6; i++) {
    const digit = digits[i + 1]!
    modules += parity[i] === 'L' ? L_CODES[digit]! : G_CODES[digit]!
  }
  modules += CENTRE
  // Right half — digits 8..13 (indices 7..12), always R.
  for (let i = 0; i < 6; i++) {
    modules += R_CODES[digits[i + 7]!]!
  }
  modules += GUARD

  return modules
}

/**
 * The EAN-13 as an inline SVG: one `<rect>` per run of bar modules, plus the human-readable digits
 * beneath in a system font. Pure markup — no font, no image, no script, no external anything.
 *
 * Guard and centre bars are drawn taller than the data bars, the way a real EAN-13 is, so the code
 * reads correctly and looks like the barcodes a scanner is built to see.
 */
export function ean13Svg(code13: string): string {
  const modules = ean13Modules(code13)

  const moduleWidth = 2 // SVG user units per module
  const barsHeight = 60
  const guardHeight = 66 // guard + centre bars extend below the data bars
  const textHeight = 14
  const totalWidth = modules.length * moduleWidth // 95 × 2 = 190
  const totalHeight = guardHeight + textHeight

  // Which module indices belong to the taller guard/centre bars: start 0..2, centre 45..49, end 92..94.
  const isGuard = (i: number): boolean =>
    (i >= 0 && i < 3) || (i >= 45 && i < 50) || (i >= 92 && i < 95)

  // One <rect> per contiguous run of '1's. Fewer rects than one-per-module, and every bar is exact.
  const rects: string[] = []
  let i = 0
  while (i < modules.length) {
    if (modules[i] === '1') {
      let run = 1
      // A run must not merge a guard bar with a normal bar — they are different heights.
      while (i + run < modules.length && modules[i + run] === '1' && isGuard(i + run) === isGuard(i)) {
        run++
      }
      const x = i * moduleWidth
      const width = run * moduleWidth
      const height = isGuard(i) ? guardHeight : barsHeight
      rects.push(`<rect x="${x}" y="0" width="${width}" height="${height}" />`)
      i += run
    } else {
      i++
    }
  }

  // The human-readable line: EAN-13 conventionally prints the first digit to the LEFT of the bars and
  // the rest beneath, but printing the whole string centred beneath is universally scanned and far
  // simpler to lay out in a tiny label cell. We print the full 13-digit string.
  const textY = guardHeight + textHeight - 3

  return `<svg class="bars" viewBox="0 0 ${totalWidth} ${totalHeight}" width="${totalWidth}" height="${totalHeight}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="barcode ${code13}">
  <g fill="#000">${rects.join('')}</g>
  <text x="${totalWidth / 2}" y="${textY}" text-anchor="middle" font-family="monospace" font-size="12" letter-spacing="1" fill="#000">${code13}</text>
</svg>`
}

/**
 * Code 128 patterns (value 0..106). Each string is 11 modules for data symbols; STOP is 13.
 * Used for SKUs that are not 13-digit EAN (e.g. F0104006 on the owner's sample stickers).
 */
const CODE128_PATTERNS: string[] = [
  '11011001100', '11001101100', '11001100110', '10010011000', '10010001100',
  '10001001100', '10011001000', '10011000100', '10001100100', '11001001000',
  '11001000100', '11000100100', '10110011100', '10011011100', '10011001110',
  '10111001100', '10011101100', '10011100110', '11001110010', '11001011100',
  '11001001110', '11011100100', '11001110100', '11101101110', '11101001100',
  '11100101100', '11100100110', '11101100100', '11100110100', '11100110010',
  '11011011000', '11011000110', '11000110110', '10100011000', '10001011000',
  '10001000110', '10110001000', '10001101000', '10001100010', '11010001000',
  '11000101000', '11000100010', '10110111000', '10110001110', '10001101110',
  '10111011000', '10111000110', '10001110110', '11101110110', '11010001110',
  '11000101110', '11011101000', '11011100010', '11011101110', '11101011000',
  '11101000110', '11100010110', '11101101000', '11101100010', '11100011010',
  '11101111010', '11001000010', '11110001010', '10100110000', '10100001100',
  '10010110000', '10010000110', '10000101100', '10000100110', '10110010000',
  '10110000100', '10011010000', '10011000010', '10000110100', '10000110010',
  '11000010010', '11001010000', '11110111010', '11000010100', '10001111010',
  '10100111100', '10010111100', '10010011110', '10111100100', '10011110100',
  '10011110010', '11110100100', '11110010100', '11110010010', '11011011110',
  '11011110110', '11110110110', '10101111000', '10100011110', '10001011110',
  '10111101000', '10111100010', '11110101000', '11110100010', '10111011110',
  '10111101110', '11101011110', '11110101110', '11010000100', '11010010000',
  '11010011100', '11000111010'
]

const CODE128_START_B = 104
const CODE128_STOP = 106

/**
 * Code 128 subset B module string for alphanumeric SKUs. Pure TypeScript — no library.
 * Characters outside printable ASCII (32..126) are dropped so a weird SKU still draws something.
 */
export function code128Modules(text: string): string {
  const chars = [...text].filter((ch) => {
    const c = ch.charCodeAt(0)
    return c >= 32 && c <= 126
  })
  if (chars.length === 0) return ''

  const values: number[] = [CODE128_START_B]
  for (const ch of chars) values.push(ch.charCodeAt(0) - 32)

  let checksum = CODE128_START_B
  for (let i = 1; i < values.length; i++) checksum += values[i]! * i
  values.push(checksum % 103)
  values.push(CODE128_STOP)

  let modules = ''
  for (const v of values) modules += CODE128_PATTERNS[v]!
  modules += '11' // stop has 2 extra termination bars
  return modules
}

/** Code 128 as inline SVG — bars + human-readable text underneath (sample sticker layout). */
export function code128Svg(text: string): string {
  const modules = code128Modules(text)
  if (modules === '') {
    return `<div class="digits-only">${escapeHtml(text)}</div>`
  }

  const moduleWidth = 2
  const barsHeight = 60
  const textHeight = 14
  const totalWidth = modules.length * moduleWidth
  const totalHeight = barsHeight + textHeight

  const rects: string[] = []
  let i = 0
  while (i < modules.length) {
    if (modules[i] === '1') {
      let run = 1
      while (i + run < modules.length && modules[i + run] === '1') run++
      rects.push(
        `<rect x="${i * moduleWidth}" y="0" width="${run * moduleWidth}" height="${barsHeight}" />`
      )
      i += run
    } else {
      i++
    }
  }

  const safe = escapeHtml(text)
  const textY = barsHeight + textHeight - 3
  return `<svg class="bars" viewBox="0 0 ${totalWidth} ${totalHeight}" width="${totalWidth}" height="${totalHeight}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="barcode ${safe}">
  <g fill="#000">${rects.join('')}</g>
  <text x="${totalWidth / 2}" y="${textY}" text-anchor="middle" font-family="monospace" font-size="12" letter-spacing="1" fill="#000">${safe}</text>
</svg>`
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SHEET
// ═══════════════════════════════════════════════════════════════════════════════════════════════

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Clamp the layout settings to something sane — a hand-edited settings row is not to be trusted. */
function resolveLayout(opts: LabelSheetOptions): {
  perRow: number
  widthMm: number
  heightMm: number
} {
  const perRow = Math.min(6, Math.max(1, Math.trunc(opts.perRow) || 3))
  const widthMm = Math.min(210, Math.max(20, Math.trunc(opts.widthMm) || 63))
  const heightMm = Math.min(297, Math.max(15, Math.trunc(opts.heightMm) || 30))
  return { perRow, widthMm, heightMm }
}

function codeHtml(label: LabelSpec, style: LabelCodeStyle): string {
  const showBars = style === 'barcode' || style === 'both'
  const showQr = style === 'qr' || style === 'both'

  // EAN-13 for 13-digit codes; Code 128 for SKUs like F0104006 (matches the Zebra EPL path).
  const bars = showBars
    ? /^\d{13}$/.test(label.barcode)
      ? ean13Svg(label.barcode)
      : code128Svg(label.barcode)
    : ''
  const qr = showQr
    ? qrSvg(label.barcode, { moduleSize: 3, quiet: 2, className: 'qr' })
    : ''

  if (style === 'both' && bars && qr) {
    return `<div class="codes both">${bars}${qr}</div>`
  }
  if (bars) return `<div class="codes">${bars}</div>`
  if (qr) return `<div class="codes">${qr}</div>`
  // Fallback: at least print the digits so the sticker is not blank.
  return `<div class="codes"><div class="digits-only">${escapeHtml(label.barcode)}</div></div>`
}

function labelCellHtml(label: LabelSpec, opts: LabelSheetOptions): string {
  const style: LabelCodeStyle = opts.codeStyle ?? 'barcode'
  const shop =
    opts.shopName && opts.shopName.trim() !== ''
      ? `<div class="shop">${escapeHtml(opts.shopName.trim().toUpperCase())}</div>`
      : ''
  const price =
    opts.showPrice && label.price != null
      ? `<div class="price">${escapeHtml(formatMoney(label.price, { symbol: opts.currencySymbol }))}</div>`
      : ''

  // Sample shelf sticker: shop → product → barcode (with code under bars). No SKU line, no price
  // unless Settings turns price on.
  return `<div class="label">
  ${shop}
  <div class="name">${escapeHtml(label.name.toUpperCase())}</div>
  ${codeHtml(label, style)}
  ${price}
</div>`
}

export function renderLabelSheetHtml(labels: LabelSpec[], opts: LabelSheetOptions): string {
  const { perRow, widthMm, heightMm } = resolveLayout(opts)
  const layout: LabelLayoutMode = opts.layout ?? 'sheet'
  const style: LabelCodeStyle = opts.codeStyle ?? 'barcode'

  const cells = labels.map((label) => labelCellHtml(label, { ...opts, codeStyle: style })).join('\n')
  const empty =
    labels.length === 0
      ? '<div class="empty">No labels to print.</div>'
      : ''

  // Roll = one sticker per page, page exactly the label size (Zebra LP2824 and friends).
  // Sheet = A4 grid for PDF export / office-sheet stock.
  const pageCss =
    layout === 'roll'
      ? `@page { size: ${widthMm}mm ${heightMm}mm; margin: 0; }`
      : `@page { size: A4; margin: 8mm; }`

  const bodyInner =
    layout === 'roll'
      ? labels
          .map(
            (label) =>
              `<div class="roll-page">${labelCellHtml(label, { ...opts, codeStyle: style })}</div>`
          )
          .join('\n') || empty
      : `<div class="sheet">\n${cells}\n</div>\n${empty}`

  const codeMaxH = Math.max(8, heightMm - (layout === 'roll' ? 12 : 14))

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${pageCss}

  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }

  body {
    /* System fonts ONLY — no webfont fetched or embedded. Offline + CSP (trap #13). */
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #000;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .sheet {
    display: grid;
    grid-template-columns: repeat(${perRow}, ${widthMm}mm);
    gap: 2mm;
    justify-content: center;
  }

  /* One sticker = one page on a roll printer. No trailing blank page (trap #16). */
  .roll-page {
    width: ${widthMm}mm;
    height: ${heightMm}mm;
    page-break-after: always;
    break-after: page;
  }
  .roll-page:last-child {
    page-break-after: auto;
    break-after: auto;
  }

  /* No box-shadow anywhere — Chromium prints it as a grey block (trap #12). A hairline border is the
     cut guide for sheet stock; on roll stock the border is omitted so it does not burn a frame. */
  .label {
    width: ${widthMm}mm;
    height: ${heightMm}mm;
    border: ${layout === 'roll' ? 'none' : '0.2mm dashed #bbb'};
    padding: ${layout === 'roll' ? '1mm' : '1.5mm'};
    overflow: hidden;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 0.4mm;
    page-break-inside: avoid;
    break-inside: avoid;
  }

  .shop {
    width: 100%;
    text-align: left;
    font-size: ${layout === 'roll' ? '7.5pt' : '9pt'};
    line-height: 1.05;
    font-weight: 700;
    letter-spacing: 0.02em;
    max-height: 1.2em;
    overflow: hidden;
    white-space: nowrap;
  }

  .name {
    width: 100%;
    text-align: left;
    font-size: ${layout === 'roll' ? '6.5pt' : '8pt'};
    line-height: 1.1;
    font-weight: 600;
    /* Two lines at most — a long name wraps, then is clipped so it can never push the code out. */
    max-height: 2.2em;
    overflow: hidden;
  }

  .codes {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1.5mm;
    flex: 1 1 auto;
    min-height: 0;
  }
  .codes.both { justify-content: space-around; }
  .codes svg.bars { width: ${style === 'both' ? '58%' : '100%'}; height: auto; max-height: ${codeMaxH}mm; }
  .codes svg.qr { width: ${style === 'both' ? '32%' : '70%'}; height: auto; max-height: ${codeMaxH}mm; }
  .digits-only { font-family: monospace; font-size: 9pt; letter-spacing: 1px; }

  .price { font-size: ${layout === 'roll' ? '8pt' : '10pt'}; font-weight: 700; align-self: flex-start; }

  .empty { padding: 20mm; text-align: center; color: #666; }
</style>
</head>
<body>
${bodyInner}
</body>
</html>`
}

export async function renderLabelSheetPdf(
  labels: LabelSpec[],
  opts: LabelSheetOptions
): Promise<Buffer> {
  return htmlToPdfBuffer(renderLabelSheetHtml(labels, opts))
}
