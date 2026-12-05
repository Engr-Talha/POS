import { formatMoney } from '@shared/money'
import { code128Modules, type LabelCodeStyle, type LabelSpec, type LabelSheetOptions } from './label'
import { encodeQrModules } from './qr'

/**
 * EPL2 LABEL JOBS for Zebra LP2824 (and other EPL thermal label printers).
 *
 * Layout matches the shop's shelf stickers (owner sample):
 *
 *   SHOP NAME
 *   PRODUCT NAME
 *   ||||||||| barcode |||||||||
 *   human-readable code
 *
 * No price on the sticker unless `labels.showPrice` is on (default off for this layout).
 *
 * WHY EPL: CUPS + PDF leaves LP2824 jobs stuck; RAW EPL2 is what the firmware prints. QR (when
 * enabled) is a `GW` bitmap — EPL has no QR command.
 *
 * DPI defaults to 203 (LP2824). Size from Settings (`labels.widthMm` / `heightMm`).
 */

const DEFAULT_DPI = 203

function mmToDots(mm: number, dpi: number): number {
  return Math.max(1, Math.round((mm / 25.4) * dpi))
}

/** EPL string fields: no double-quotes; keep it short for a tiny sticker. */
function eplText(value: string, max = 28): string {
  return value.replace(/[\r\n"]/g, ' ').trim().slice(0, max)
}

/**
 * Pack a boolean module matrix into EPL `GW` binary: row-major, MSB = leftmost dot, rows padded to
 * a whole number of bytes. `scale` repeats each module into scale×scale dots.
 */
export function packGwBitmap(
  modules: boolean[][],
  scale: number,
  quietModules = 2
): { widthBytes: number; height: number; data: Buffer } {
  const n = modules.length
  const quiet = Math.max(0, quietModules)
  const dim = (n + quiet * 2) * scale
  const widthBytes = Math.ceil(dim / 8)
  const data = Buffer.alloc(widthBytes * dim, 0)

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!modules[r]![c]) continue
      for (let sr = 0; sr < scale; sr++) {
        for (let sc = 0; sc < scale; sc++) {
          const y = (r + quiet) * scale + sr
          const x = (c + quiet) * scale + sc
          const byteIndex = y * widthBytes + (x >>> 3)
          data[byteIndex]! |= 0x80 >>> (x & 7)
        }
      }
    }
  }

  return { widthBytes, height: dim, data }
}

/**
 * Pack a 1D module string (`1101001…`) into an EPL `GW` bitmap — used for Code 128 on codes that
 * are not EAN-13. Drawing the bars ourselves avoids LP2824 firmware quirks with alphanumeric `B`
 * commands (those were printing the human-readable text with empty bars).
 */
export function pack1dGwBitmap(
  modules: string,
  moduleWidthDots: number,
  heightDots: number
): { widthBytes: number; height: number; data: Buffer; widthDots: number } {
  const widthDots = modules.length * moduleWidthDots
  const widthBytes = Math.ceil(widthDots / 8)
  const data = Buffer.alloc(widthBytes * heightDots, 0)

  for (let i = 0; i < modules.length; i++) {
    if (modules[i] !== '1') continue
    for (let dx = 0; dx < moduleWidthDots; dx++) {
      const x = i * moduleWidthDots + dx
      const byteCol = x >>> 3
      const bit = 0x80 >>> (x & 7)
      for (let y = 0; y < heightDots; y++) {
        data[y * widthBytes + byteCol]! |= bit
      }
    }
  }

  return { widthBytes, height: heightDots, data, widthDots }
}

function buildOneLabel(
  label: LabelSpec,
  opts: {
    widthDots: number
    heightDots: number
    codeStyle: LabelCodeStyle
    showPrice: boolean
    shopName: string
    currencySymbol: string
  }
): Buffer {
  const { widthDots, heightDots, codeStyle, shopName } = opts
  const parts: Buffer[] = []
  // Eltron/Zebra EPL2 wants CR+LF. Strip non-ASCII so a fancy dash in a product name cannot
  // corrupt the rest of the job (which would also blank the barcode that follows).
  const push = (s: string): void => {
    const ascii = s.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '?')
    parts.push(Buffer.from(ascii.replace(/\n/g, '\r\n'), 'ascii'))
  }

  push('N\n')
  push(`q${widthDots}\n`)
  push(`Q${heightDots},26\n`)

  // ── Shop name (top) — like "F.T.RIAZ TRADERSS" ─────────────────────────────
  if (shopName.trim() !== '') {
    push(`A10,8,0,3,1,1,N,"${eplText(shopName.toUpperCase(), 32)}"\n`)
  }

  // ── Product name — like "Y91 BF3 BATTERY FIX" ──────────────────────────────
  const nameY = shopName.trim() !== '' ? 36 : 8
  push(`A10,${nameY},0,2,1,1,N,"${eplText(label.name.toUpperCase(), 32)}"\n`)

  const showBars = codeStyle === 'barcode' || codeStyle === 'both'
  const showQr = codeStyle === 'qr' || codeStyle === 'both'
  const barY = nameY + 28
  const code = eplText(label.barcode, 40)
  const isEan13 = /^\d{13}$/.test(code)

  if (showBars) {
    const reservedBottom = opts.showPrice && label.price != null ? 48 : 36
    const barHeight = showQr ? 50 : Math.min(80, Math.max(40, heightDots - barY - reservedBottom))

    if (isEan13) {
      // Native EAN-13 — proven on this LP2824 (Basmati / bottled water stickers).
      // p6 is unused for E30; keep 2 for a valid field. B = digits under the bars.
      push(`B20,${barY},0,E30,2,2,${barHeight},B,"${code}"\n`)
    } else {
      // Alphanumeric / short codes (BL5C, AUT048…, F0104006): draw Code 128 as a GW graphic.
      // Native `B` with type 1/1B was leaving empty bars and only the text on this printer.
      const modules = code128Modules(code)
      if (modules !== '') {
        const moduleW = 2
        const { widthBytes, height, data, widthDots: barWidth } = pack1dGwBitmap(
          modules,
          moduleW,
          barHeight
        )
        // Centre the bars in the label width when they fit; otherwise left-align with a small margin.
        const barX = barWidth + 20 <= widthDots ? Math.max(10, Math.floor((widthDots - barWidth) / 2)) : 10
        push(`GW${barX},${barY},${widthBytes},${height},`)
        parts.push(data)
        push('\n')
        // Human-readable code under the bars (same place as the sample sticker).
        const textY = barY + barHeight + 4
        push(`A${barX},${textY},0,1,1,1,N,"${code}"\n`)
      } else {
        push(`A20,${barY},0,2,1,1,N,"${code}"\n`)
      }
    }
  }

  if (showQr) {
    const modules = encodeQrModules(label.barcode)
    const scale = showBars ? 3 : 4
    const { widthBytes, height, data } = packGwBitmap(modules, scale, 2)
    const qrX = showBars ? Math.max(220, widthDots - widthBytes * 8 - 10) : 20
    const qrY = barY
    push(`GW${qrX},${qrY},${widthBytes},${height},`)
    parts.push(data)
    push('\n')
  }

  if (!showBars && !showQr) {
    push(`A10,${barY},0,2,1,1,N,"${code}"\n`)
  }

  // Price only when Settings → "Print the price on the label" is on (sample stickers omit it).
  if (opts.showPrice && label.price != null) {
    const priceY = Math.max(barY + 90, heightDots - 28)
    const priceText = formatMoney(label.price, { symbol: opts.currencySymbol })
    push(`A10,${priceY},0,2,1,1,N,"${eplText(priceText, 24)}"\n`)
  }

  push('P1\n')
  return Buffer.concat(parts)
}

/**
 * Build a raw EPL2 job for every label (one `N`…`P1` block each). Empty input → empty buffer.
 */
export function renderLabelsEpl(
  labels: LabelSpec[],
  opts: LabelSheetOptions,
  dpi: number = DEFAULT_DPI
): Buffer {
  const widthDots = mmToDots(opts.widthMm, dpi)
  const heightDots = mmToDots(opts.heightMm, dpi)
  const codeStyle: LabelCodeStyle = opts.codeStyle ?? 'barcode'
  const shopName = opts.shopName ?? ''
  const chunks = labels.map((label) =>
    buildOneLabel(label, {
      widthDots,
      heightDots,
      codeStyle,
      showPrice: opts.showPrice,
      shopName,
      currencySymbol: opts.currencySymbol
    })
  )
  return Buffer.concat(chunks)
}
