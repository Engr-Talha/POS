import { formatMoney } from '@shared/money'
import type { LabelCodeStyle, LabelSpec, LabelSheetOptions } from './label'

/**
 * ZPL LABEL JOBS for Windows Zebra queues (ZDesigner / Malgary "Barcode Printer").
 *
 * On this shop's Windows till, EPL2 RAW through the ZDesigner driver prints as garbage / "hex"
 * with no barcode bars. The machine also has a `Zebra LP2824-Z` driver — the `-Z` means ZPL.
 * Mac CUPS was fine with EPL; Windows needs ZPL for the same hardware.
 *
 * Layout matches the EPL stickers: shop → name → Code 128 bars → optional price.
 */

const DEFAULT_DPI = 203

function mmToDots(mm: number, dpi: number): number {
  return Math.max(1, Math.round((mm / 25.4) * dpi))
}

/** ZPL `^FD` fields: no caret/tilde/backslash; keep it short. */
function zplText(value: string, max = 28): string {
  return value
    .replace(/[\r\n^~\\]/g, ' ')
    .replace(/[^\x20-\x7E]/g, '?')
    .trim()
    .slice(0, max)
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
): string {
  const { widthDots, heightDots, codeStyle, shopName } = opts
  const lines: string[] = []
  lines.push('^XA')
  lines.push(`^PW${widthDots}`)
  lines.push(`^LL${heightDots}`)
  // Use printer-default font scaling that stays readable on 50–63 mm stock.
  lines.push('^LH0,0')

  let y = 12
  if (shopName.trim() !== '') {
    lines.push(`^FO20,${y}^A0N,28,28^FD${zplText(shopName.toUpperCase(), 32)}^FS`)
    y += 34
  }

  lines.push(`^FO20,${y}^A0N,22,22^FD${zplText(label.name.toUpperCase(), 32)}^FS`)
  y += 30

  const code = zplText(label.barcode, 40)
  const showBars = codeStyle === 'barcode' || codeStyle === 'both'
  const showQr = codeStyle === 'qr' || codeStyle === 'both'

  if (showBars && code.length > 0) {
    const barHeight = Math.min(70, Math.max(40, heightDots - y - (opts.showPrice ? 50 : 30)))
    // ^BC = Code 128. Y = print interpretation line under bars.
    lines.push('^BY2,2,0')
    lines.push(`^FO20,${y}^BCN,${barHeight},Y,N,N^FD${code}^FS`)
    y += barHeight + 28
  } else if (code.length > 0 && !showQr) {
    lines.push(`^FO20,${y}^A0N,22,22^FD${code}^FS`)
    y += 28
  }

  if (showQr && code.length > 0) {
    // ^BQ = QR. Model 2, mag 4, error M.
    const qrX = showBars ? Math.max(220, widthDots - 120) : 20
    const qrY = showBars ? y - 90 : y
    lines.push(`^FO${qrX},${Math.max(12, qrY)}^BQN,2,4^FDMA,${code}^FS`)
  }

  if (opts.showPrice && label.price != null) {
    const priceY = Math.max(y, heightDots - 32)
    const priceText = formatMoney(label.price, { symbol: opts.currencySymbol })
    lines.push(`^FO20,${priceY}^A0N,22,22^FD${zplText(priceText, 24)}^FS`)
  }

  lines.push('^XZ')
  return lines.join('\r\n') + '\r\n'
}

/**
 * Build a raw ZPL job for every label (one `^XA`…`^XZ` block each). Empty input → empty buffer.
 */
export function renderLabelsZpl(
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
  return Buffer.from(chunks.join(''), 'ascii')
}
