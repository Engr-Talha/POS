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
}

/** Combined name + displayName for matching. */
function haystack(p: NamedPrinter | string): string {
  if (typeof p === 'string') return p
  return `${p.name} ${p.displayName ?? ''}`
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

/** Prefer a real ZDesigner/Zebra queue over a generic "Barcode Printer" alias from another POS. */
function labelScore(p: NamedPrinter): number {
  const text = haystack(p)
  if (/zdesigner|zebra|eltron|lp[\s_-]?28|zd\d|zt\d/i.test(text)) return 100
  if (/godex|tsc|argox|datamax|citizen\s*cl|brother\s*ql|dymo/i.test(text)) return 80
  if (/barcode\s*printer|label\s*printer/i.test(text)) return 40
  if (looksLikeLabelPrinter(text)) return 20
  return 0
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

/** Best label / Zebra queue, preferring the real ZDesigner name over a Malgary alias. */
export function pickLabelPrinter<T extends NamedPrinter>(printers: readonly T[]): T | null {
  let best: T | null = null
  let bestScore = 0
  for (const p of printers) {
    const score = labelScore(p)
    if (score > bestScore) {
      best = p
      bestScore = score
    }
  }
  return best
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
