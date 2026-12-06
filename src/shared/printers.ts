/**
 * Printer name classification — shared by main (print path) and the renderer (Settings picker).
 *
 * Windows shops often have a pile of queues that are NOT usable for silent Chromium print
 * (OneNote, "Microsoft Print to PDF", XPS, Fax, AnyDesk) plus a second Zebra queue installed by
 * another POS (e.g. Malgary's "Barcode Printer"). Picking the first non-Zebra name for A4 invoices
 * silently targets OneNote / PDF-prompt / the wrong Zebra → "Invalid printer settings" or a 20s hang.
 * Mac lists are usually cleaner, which is why the same Settings felt fine there.
 */

export type NamedPrinter = {
  name: string
  displayName?: string
  /** Windows spooler port, e.g. USB001 — set when main can read it. */
  portName?: string
  /** Windows port description, e.g. "Zebra LP2824" vs "Virtual printer port for USB". */
  portDescription?: string
  /** Windows driver name, e.g. "Zebra LP2824-Z" (ZPL) vs "ZDesigner LP 2824". */
  driverName?: string
}

/** Combined name + displayName for matching. */
function haystack(p: NamedPrinter | string): string {
  if (typeof p === 'string') return p
  return `${p.name} ${p.displayName ?? ''}`
}

/**
 * Dead / redirected USB queues — Winspool accepts RAW jobs but they never leave the spooler
 * (PagesPrinted stays 0). Common when Malgary and Insha both install a Zebra queue: one binds to
 * the real USB001 "Zebra LP2824", the other to "Virtual printer port for USB".
 */
export function looksLikeDeadPrinterPort(portName?: string, portDescription?: string): boolean {
  const text = `${portName ?? ''} ${portDescription ?? ''}`
  return /virtual\s*printer\s*port|nul:|PORTPROMPT|file:|ts\d+:/i.test(text)
}

/** Port looks like a live USB device (or a named Zebra port). */
export function looksLikeLiveLabelPort(portName?: string, portDescription?: string): boolean {
  const text = `${portName ?? ''} ${portDescription ?? ''}`
  if (looksLikeDeadPrinterPort(portName, portDescription)) return false
  return /usb\d+|zebra|lp\s*2824|lp2824/i.test(text)
}

/**
 * Zebra / Eltron / TSC / Godex / generic barcode-label queues.
 * Includes Malgary-style "Barcode Printer" aliases — those are label drivers, never A4.
 */
export function looksLikeLabelPrinter(name: string): boolean {
  return /zebra|eltron|zdesigner|lp[\s_-]?28|zd\d|zt\d|gk\d|gx\d|godex|tsc[\s_-]?ttp|argox|datamax|citizen\s*cl|brother\s*ql|dymo|barcode\s*printer|label\s*printer|\blabel\b/i.test(
    name
  )
}

/**
 * Soft / virtual / remote queues that hang or prompt under silent `webContents.print`.
 * Never auto-pick these for receipts or A4 invoices.
 */
export function looksLikeVirtualPrinter(name: string): boolean {
  return /one\s*note|onenote|microsoft\s*print\s*to\s*pdf|print\s*to\s*pdf|xps\s*document|fax|anydesk|pdf\s*creator|bullzip|cute\s*pdf|doPDF|foxit\s*pdf|adobe\s*pdf|send\s*to\s*onenote|microsoft\s*shared\s*fax|nul:|PORTPROMPT/i.test(
    name
  )
}

/** A real office / laser / inkjet queue that Chromium can silent-print an A4 page to. */
export function isUsableOfficePrinter(p: NamedPrinter): boolean {
  const text = haystack(p)
  if (looksLikeLabelPrinter(text)) return false
  if (looksLikeVirtualPrinter(text)) return false
  return true
}

/** Prefer known desktop laser/inkjet brands when several office printers exist. */
function officeScore(p: NamedPrinter): number {
  const text = haystack(p)
  if (/laserjet|laser\s*jet|officejet|deskjet|envy|pixma|imageclass|image\s*class/i.test(text)) {
    return 100
  }
  if (/hp\b|canon|epson|brother|ricoh|lexmark|xerox|kyocera|konica|sharp|dell\s*printer|pantum/i.test(text)) {
    return 80
  }
  if (/universal\s*printing|upd\s*pcl|pcl\s*6/i.test(text)) return 60
  return 10
}

/**
 * Rank label queues. A live USB port beats a fancy ZDesigner name on a dead virtual port —
 * that is the Malgary+Windows case where "sent to ZDesigner" never peels a sticker.
 */
function labelScore(p: NamedPrinter): number {
  const text = haystack(p)
  let score = 0
  if (/zdesigner|zebra|eltron|lp[\s_-]?28|zd\d|zt\d/i.test(text)) score = 100
  else if (/godex|tsc|argox|datamax|citizen\s*cl|brother\s*ql|dymo/i.test(text)) score = 80
  else if (/barcode\s*printer|label\s*printer/i.test(text)) score = 70
  else if (looksLikeLabelPrinter(text)) score = 20
  else return 0

  if (looksLikeDeadPrinterPort(p.portName, p.portDescription)) score -= 90
  else if (looksLikeLiveLabelPort(p.portName, p.portDescription)) score += 50

  // Prefer the ZPL (`-Z`) driver — ZDesigner GDI RAW often prints garbage hex on Windows.
  const driver = p.driverName ?? ''
  if (/lp2824-z|zpl/i.test(driver)) score += 80
  else if (/zdesigner/i.test(driver)) score -= 20
  return score
}

/** Best office printer for A4 / receipts, or null if the machine only has Zebra/virtual queues. */
export function pickOfficePrinter<T extends NamedPrinter>(printers: readonly T[]): T | null {
  const usable = printers.filter(isUsableOfficePrinter)
  if (usable.length === 0) return null
  let best = usable[0]!
  let bestScore = officeScore(best)
  for (let i = 1; i < usable.length; i++) {
    const p = usable[i]!
    const score = officeScore(p)
    if (score > bestScore) {
      best = p
      bestScore = score
    }
  }
  return best
}

/** Label queues ranked best-first (live USB Zebra / Malgary alias before dead virtual ports). */
export function rankLabelPrinters<T extends NamedPrinter>(printers: readonly T[]): T[] {
  return printers
    .filter((p) => labelScore(p) > 0)
    .slice()
    .sort((a, b) => labelScore(b) - labelScore(a))
}

/** Best label / Zebra queue — live USB port wins over a ZDesigner name on a dead virtual port. */
export function pickLabelPrinter<T extends NamedPrinter>(printers: readonly T[]): T | null {
  return rankLabelPrinters(printers)[0] ?? null
}

/**
 * True when a saved Settings name is unusable for silent A4/receipt print and should be healed
 * (re-auto-picked) the next time Settings loads the OS list.
 */
export function shouldRepickOfficePrinter(savedName: string): boolean {
  const name = savedName.trim()
  if (name === '') return false
  return looksLikeLabelPrinter(name) || looksLikeVirtualPrinter(name)
}
