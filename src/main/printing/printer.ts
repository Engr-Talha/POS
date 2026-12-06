import { BrowserWindow } from 'electron'
import { execFile } from 'node:child_process'
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ReceiptData, ReceiptWidth } from '@shared/receipt'
import type { QuotationData } from '@shared/sales'
import type { DrawerOutcome, PrintOutcome, PrinterInfo } from '@shared/ipc'
import { AppError, ErrorCode } from '@shared/result'
import {
  looksLikeDeadPrinterPort,
  looksLikeLabelPrinter,
  looksLikeVirtualPrinter,
  pickLabelPrinter,
  pickOfficePrinter,
  rankLabelPrinters,
  shouldRepickOfficePrinter
} from '@shared/printers'
import { renderReceiptHtml } from './receipt'
import { renderQuotationHtml } from './quotation'
import { renderInvoiceA4Html, type InvoiceA4Data, type InvoiceA4Options } from './invoice-a4'
import log from '../logger'

// Re-export so existing imports from this module (and tests) keep working.
export {
  looksLikeDeadPrinterPort,
  looksLikeLabelPrinter,
  looksLikeVirtualPrinter,
  pickLabelPrinter,
  pickOfficePrinter,
  rankLabelPrinters,
  shouldRepickOfficePrinter
}

/**
 * THE PRINTER AND THE CASH DRAWER — the two pieces of hardware this app touches.
 *
 * ── THE ONE RULE THAT OUTRANKS EVERYTHING ELSE IN THIS FILE ─────────────────────────────────────
 *
 * A PRINTER JAM MUST NEVER LOSE A COMPLETED SALE.
 *
 * By the time anything here runs, the money has been taken, the stock has moved and the journal has
 * posted — all committed, in one transaction, by services/sales.ts. Out of paper is a Tuesday. So
 * NOTHING in this file throws: `printReceipt` and `openCashDrawer` return an OUTCOME
 * ({ printed: false, problem }) and the caller carries on. The cashier is told the receipt did not
 * print and is offered a reprint; they are never told the sale failed, because it did not.
 *
 * This is why the two exported entry points have no `throws` in them at all, and why the temp-file
 * cleanup and the window teardown sit in `finally` blocks. A shop doing 1000 sales a day will hit
 * every one of these paths within a month.
 *
 * ── HOW A RECEIPT ACTUALLY GETS ONTO PAPER ──────────────────────────────────────────────────────
 *
 * renderReceiptHtml() -> a temp FILE -> loadFile() in a hidden window -> webContents.print().
 *
 * NEVER loadURL('data:...'). Large HTML (an embedded font is enough) silently breaks a data URL, and
 * the receipt comes out blank or half-printed. Write the file. (Trap #11.)
 *
 * ── HOW THE DRAWER ACTUALLY OPENS ───────────────────────────────────────────────────────────────
 *
 * The cash drawer is a peripheral OF THE PRINTER — a solenoid on the end of an RJ11 cable. It opens
 * when the printer receives an ESC/POS "kick" code (`drawer.kickCode`, default `27,112,0,25,250` =
 * ESC p 0 25 250).
 *
 * Chromium prints HTML *through the driver* and cannot send raw bytes, so the kick has to go round
 * it: the bytes are written to a file and handed to the OS spooler as a RAW job. See sendRaw().
 *
 * ── EVERY NUMBER HERE COMES FROM SETTINGS ───────────────────────────────────────────────────────
 *
 * `printer.receiptWidth`, `printer.name`, `printer.copies`, `drawer.enabled`, `drawer.kickCode`.
 * Not one of them is a constant in this file — a different shop has a different printer.
 * (CLAUDE.md §4.) The two timeouts below are the exception, and they are explained where they sit.
 */

/**
 * HOW LONG WE WAIT FOR THE PRINTER BEFORE WE GIVE THE CASHIER THEIR TILL BACK.
 *
 * `webContents.print()` takes a callback, and a printer that is switched off, jammed, or waiting on a
 * driver dialog can simply never call it. Without this, the promise never settles, the IPC call never
 * returns, and the Sell screen hangs forever after a sale that has ALREADY been committed — the
 * single worst outcome available to this file. So we give up, tell them, and offer a reprint.
 *
 * These are hardware safety valves, not business rules, which is why they are not in the settings
 * registry. If a shop ever turns out to have a printer slower than 20s, they become settings.
 */
/** Silent jobs to a named printer should finish quickly. */
const PRINT_TIMEOUT_MS = 20_000
/** The OS print dialog waits for a human — do not kill it after 20 seconds. */
const PRINT_DIALOG_TIMEOUT_MS = 5 * 60_000
/** Drawer kick is tiny; give the spooler a short fuse. */
const DRAWER_TIMEOUT_MS = 5_000
/**
 * EPL label jobs (and a fat GW bitmap) can take longer to hand to the Windows spooler than a
 * five-byte drawer kick. Same safety valve idea as PRINT_TIMEOUT_MS — never hang the till forever.
 */
const RAW_TIMEOUT_MS = 30_000

/**
 * Safe temp directory for print jobs.
 * On some Windows accounts TEMP is an 8.3 short path (`FT8149~1.RIA`); resolve it so PowerShell
 * `-File` and Chromium `loadFile` always see the real path.
 */
function printTempRoot(): string {
  try {
    return realpathSync(tmpdir())
  } catch {
    return tmpdir()
  }
}

/** `printer.copies` is 1–5 in the registry. A hand-edited settings row is not to be trusted. */
const MIN_COPIES = 1
const MAX_COPIES = 5

// ═════════════════════════════════════════════════════════════════════════════
// The pure bits — the ones that decide something, and are therefore tested
// ═════════════════════════════════════════════════════════════════════════════

/**
 * THE ESC/POS KICK CODE, from the text the owner typed in Settings, to bytes.
 *
 * "27,112,0,25,250" -> <27 70 00 19 fa>. Decimal, comma-separated, one byte each — the notation every
 * thermal-printer manual in this market prints on the back page, which is where a shopkeeper will be
 * copying it from.
 *
 * It is STRICT on purpose. A drawer that does not open is a support call; a drawer that opens on a
 * *corrupted* code is a printer spitting out garbage characters mid-receipt. If the code is not a list
 * of plain numbers 0–255, we refuse it and say so in words the owner can act on.
 */
export function parseKickCode(text: string): Buffer {
  const raw = text.trim()

  if (raw === '') {
    throw new AppError(
      ErrorCode.VALIDATION,
      'No cash drawer code is set. An owner can set it in Settings → Hardware.',
      'drawer.kickCode is empty'
    )
  }

  const bytes = raw.split(',').map((token) => {
    const part = token.trim()

    if (!/^\d+$/.test(part)) {
      throw new AppError(
        ErrorCode.VALIDATION,
        'The cash drawer code in Settings is not valid. It should be plain numbers separated by commas, like 27,112,0,25,250.',
        `drawer.kickCode contains a non-numeric part: "${part}"`
      )
    }

    const value = Number(part)
    if (value > 255) {
      throw new AppError(
        ErrorCode.VALIDATION,
        'The cash drawer code in Settings is not valid. Each number must be between 0 and 255.',
        `drawer.kickCode part out of range: ${value}`
      )
    }

    return value
  })

  return Buffer.from(bytes)
}

/**
 * The paper width, from the setting. Anything unrecognised falls back to 80mm rather than throwing:
 * a receipt on the wrong width is a receipt; no receipt at all is a customer with no proof of purchase.
 */
export function resolveWidth(value: unknown): ReceiptWidth {
  return value === '58mm' ? '58mm' : '80mm'
}

/** `printer.copies`, clamped to what the registry allows. A settings row is data, and data can be wrong. */
export function clampCopies(value: unknown): number {
  const n = Math.trunc(Number(value))
  if (!Number.isFinite(n)) return MIN_COPIES
  return Math.min(MAX_COPIES, Math.max(MIN_COPIES, n))
}

// ═════════════════════════════════════════════════════════════════════════════
// Printing
// ═════════════════════════════════════════════════════════════════════════════

export type PrintReceiptOptions = {
  /** `printer.receiptWidth`. */
  width: ReceiptWidth
  /** `printer.name`. Empty = the system default printer. */
  printerName: string
  /** `printer.copies`. */
  copies: number
}

/**
 * PRINT A RECEIPT. NEVER THROWS — see the file header.
 *
 * The sale that produced this ReceiptData is already committed. Whatever happens in here, the shop's
 * books are correct and the customer has been charged. The worst this function may do is come back and
 * say "it did not print", which the Sell screen turns into a warning and a Print again button.
 */
export async function printReceipt(
  data: ReceiptData,
  options: PrintReceiptOptions
): Promise<PrintOutcome> {
  const copies = clampCopies(options.copies)
  const deviceName = options.printerName.trim()
  const printerName = deviceName === '' ? null : deviceName

  try {
    const html = renderReceiptHtml(data, options.width)
    await printHtml(html, { deviceName, copies })

    log.info(
      `[printer] receipt ${data.invoiceNo} printed x${copies} on ` +
        `${printerName ?? 'the system default printer'}`
    )

    return { printed: true, copies, printerName, problem: null }
  } catch (error) {
    const technical = error instanceof Error ? error.message : String(error)
    // LOUD in the log, because this is the one failure the shopkeeper will phone about.
    log.error(`[printer] receipt ${data.invoiceNo} DID NOT PRINT: ${technical}`)

    return {
      printed: false,
      copies: 0,
      printerName,
      problem:
        'The sale is saved, but the receipt did not print. Pick your receipt printer in Settings → Printer (not the Zebra label printer), or leave it blank and choose a printer in the print window — then try again.'
    }
  }
}

/**
 * PRINT A QUOTATION — the offer, on the same thermal paper, from the same settings. NEVER THROWS.
 *
 * It is its own function for the same reason `renderQuotationHtml` is its own template: a quote and a
 * receipt are two documents, and a shared function behind an `isQuote` flag is one forgotten `if` away
 * from printing a blank invoice number on a document the customer reads as a bill.
 *
 * WHAT IS AT STAKE HERE IS LESS THAN A RECEIPT, AND THE RULE STILL HOLDS. No money has been taken and no
 * number drawn, so a jam costs nothing but paper — but the caller is still told in a sentence rather than
 * an exception, so the quote-saved toast can offer "Print again" exactly as the sale's does. Failing
 * loudly here would be a red box over a cart the cashier has already parked safely.
 */
export async function printQuotation(
  data: QuotationData,
  options: PrintReceiptOptions
): Promise<PrintOutcome> {
  const copies = clampCopies(options.copies)
  const deviceName = options.printerName.trim()
  const printerName = deviceName === '' ? null : deviceName

  try {
    const html = renderQuotationHtml(data, options.width)
    await printHtml(html, { deviceName, copies })

    log.info(
      `[printer] quotation #${data.quoteId} printed x${copies} on ` +
        `${printerName ?? 'the system default printer'}`
    )

    return { printed: true, copies, printerName, problem: null }
  } catch (error) {
    const technical = error instanceof Error ? error.message : String(error)
    log.error(`[printer] quotation #${data.quoteId} DID NOT PRINT: ${technical}`)

    return {
      printed: false,
      copies: 0,
      printerName,
      problem:
        'The quotation is saved, but it did not print. Pick a printer in Settings → Printer, or leave it blank and choose one in the print window — then try again from the Quotations list.'
    }
  }
}

/**
 * PRINT AN A4 INVOICE — a sale or a purchase, on a full page with the shop letterhead. NEVER THROWS,
 * exactly like printReceipt: for a sale this runs AFTER the sale is committed (the money is taken, the
 * stock has moved), so a printer jam must never surface as a failed sale. It comes back with an OUTCOME
 * and the caller carries on. (For a purchase reprint nothing is at stake but paper, and the same gentle
 * contract still lets the drawer offer "Print again".)
 *
 * This is the A4 branch of the format switch (`invoice.printFormat`): 'a4' prints this, 'thermal' prints
 * the slip. renderInvoiceA4Html builds the HTML; the existing printHtml() puts it on paper.
 *
 * ── WHEN THE ONLY PRINTER IS A ZEBRA ─────────────────────────────────────────────────────────────
 *
 * Chromium print to a label printer fails with "Invalid printer settings" (see main.log). We detect
 * that case UP FRONT and return `suggestSavePdf` so the IPC layer can open a Save PDF dialog instead
 * of showing a useless error. The Zebra stays for barcode labels (EPL raw) only.
 */
export async function printInvoiceA4(
  data: InvoiceA4Data,
  invoiceOpts: InvoiceA4Options,
  options: PrintReceiptOptions
): Promise<PrintOutcome & { suggestSavePdf?: boolean }> {
  const copies = clampCopies(options.copies)
  let deviceName = options.printerName.trim()

  const devices = await listPrinters()
  const bestOffice = pickOfficePrinter(devices)

  // Label queue, OneNote / Print-to-PDF / XPS, or a stale name from another PC — never silent-print
  // A4 there. Prefer the best real office printer (HP etc.); only fall back to PDF when none exist.
  if (deviceName !== '' && shouldRepickOfficePrinter(deviceName)) {
    log.warn(
      `[printer] A4 ${data.kind} ${data.number}: refusing unusable printer "${deviceName}"` +
        (bestOffice ? ` — using ${bestOffice.name}` : ' — suggest PDF')
    )
    if (!bestOffice) {
      return {
        printed: false,
        copies: 0,
        printerName: deviceName,
        problem: looksLikeLabelPrinter(deviceName)
          ? 'That printer is for barcode labels only. Saving a PDF instead so you can print the invoice from Preview, or email it.'
          : 'That printer cannot print an invoice page (PDF / OneNote / Fax). Saving a PDF instead — open it and print from there, or pick the HP in Settings → Printer.',
        suggestSavePdf: true
      }
    }
    deviceName = bestOffice.name
  } else if (deviceName === '') {
    // Blank Settings: pick HP/LaserJet-class, never the first Windows virtual queue.
    if (!bestOffice) {
      log.warn(
        `[printer] A4 ${data.kind} ${data.number}: no office printer on this computer — suggest PDF`
      )
      return {
        printed: false,
        copies: 0,
        printerName: null,
        problem:
          'No A4/office printer is set up on this computer (the Zebra is for labels only). Saving a PDF instead — open it and print from there, or email it.',
        suggestSavePdf: true
      }
    }
    deviceName = bestOffice.name
  } else {
    // Settings may hold a name typed on another PC, or Windows displayName vs name drift.
    deviceName = await resolvePrinterDeviceName(deviceName)
  }

  const printerName = deviceName === '' ? null : deviceName

  try {
    const html = renderInvoiceA4Html(data, invoiceOpts)
    // A4 office printers reject Chromium's `margins: none` with "Invalid printer settings"
    // (that option is for thermal rolls). Use default margins + letterhead shading.
    await printHtml(html, {
      deviceName,
      copies,
      paper: 'a4'
    })

    log.info(
      `[printer] A4 ${data.kind} invoice ${data.number} printed x${copies} on ` +
        `${printerName ?? 'the system default printer'}`
    )

    return { printed: true, copies, printerName, problem: null }
  } catch (error) {
    const technical = error instanceof Error ? error.message : String(error)
    log.error(`[printer] A4 ${data.kind} invoice ${data.number} DID NOT PRINT: ${technical}`)

    // Retry on the best office printer, then the system print dialog — never leave the cashier stuck.
    const retryTargets: string[] = []
    if (bestOffice && bestOffice.name !== deviceName) retryTargets.push(bestOffice.name)
    retryTargets.push('') // empty = OS print dialog / system default

    for (const retryName of retryTargets) {
      try {
        const html = renderInvoiceA4Html(data, invoiceOpts)
        await printHtml(html, { deviceName: retryName, copies, paper: 'a4' })
        log.info(
          `[printer] A4 ${data.kind} invoice ${data.number} printed x${copies} via ` +
            `${retryName === '' ? 'system default / print dialog' : retryName} ` +
            `(retry after failure on "${deviceName}")`
        )
        return {
          printed: true,
          copies,
          printerName: retryName === '' ? null : retryName,
          problem: null
        }
      } catch (retryError) {
        const retryTechnical =
          retryError instanceof Error ? retryError.message : String(retryError)
        log.error(`[printer] A4 retry on "${retryName || 'system default'}" failed: ${retryTechnical}`)
      }
    }

    return {
      printed: false,
      copies: 0,
      printerName,
      problem:
        'The invoice did not print. Check the HP/office printer is on and selected in Settings → Printer — or tap Save PDF.',
      suggestSavePdf: true
    }
  }
}

/**
 * AN A4 INVOICE -> a PDF buffer, for a shop with no A4 printer that wants to SAVE or email it. An export,
 * like a report PDF — it DOES throw on failure (there is no committed sale to protect; the owner clicked
 * "Save as PDF" and wants to be told plainly if it did not work). htmlToPdfBuffer honours the page size.
 */
export async function invoiceA4ToPdfBuffer(
  data: InvoiceA4Data,
  invoiceOpts: InvoiceA4Options
): Promise<Buffer> {
  return htmlToPdfBuffer(renderInvoiceA4Html(data, invoiceOpts), invoiceOpts.pageSize)
}

/**
 * HTML -> paper. The temp file and the hidden window are both torn down in `finally`, because a shop
 * doing 1000 sales a day would otherwise leak 1000 windows and 1000 temp files before closing time.
 */
async function printHtml(
  html: string,
  options: {
    deviceName: string
    copies: number
    /** Custom page size in millimetres — used for roll label stock (Zebra). Omit for receipts. */
    pageSizeMm?: { widthMm: number; heightMm: number }
    /**
     * 'thermal' (default) — margins none, no background (till roll).
     * 'a4' — default margins + background. HP/LaserJet drivers reject `margins: none` with
     * "Invalid printer settings".
     */
    paper?: 'thermal' | 'a4'
  }
): Promise<void> {
  const dir = mkdtempSync(join(printTempRoot(), 'pos-receipt-'))
  const file = join(dir, 'receipt.html')
  writeFileSync(file, html, 'utf8')

  const paper = options.paper ?? 'thermal'
  // Match Settings → OS list (case / displayName), so a Windows silent job does not miss the queue.
  const deviceName =
    options.deviceName.trim() === ''
      ? ''
      : await resolvePrinterDeviceName(options.deviceName.trim())
  // Named printer → silent (hidden window). No name → OS dialog needs a VISIBLE window.
  const silent = deviceName !== ''

  const window = new BrowserWindow({
    show: !silent,
    width: silent ? 400 : 820,
    height: silent ? 300 : 1100,
    title: 'Print',
    webPreferences: {
      javascript: false,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  try {
    // loadFile — NOT loadURL('data:...') (trap #11).
    await window.loadFile(file)

    // Electron: microns for custom sizes, or a named size like 'A4'.
    const pageSize = options.pageSizeMm
      ? {
          width: Math.round(options.pageSizeMm.widthMm * 1000),
          height: Math.round(options.pageSizeMm.heightMm * 1000)
        }
      : paper === 'a4'
        ? 'A4'
        : undefined

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => {
          reject(
            new Error(
              silent
                ? `the printer did not respond within ${PRINT_TIMEOUT_MS}ms`
                : 'the print window was left open too long — try again'
            )
          )
        },
        silent ? PRINT_TIMEOUT_MS : PRINT_DIALOG_TIMEOUT_MS
      )

      window.webContents.print(
        {
          silent,
          printBackground: paper === 'a4',
          // Thermal rolls measure margins in HTML. A4 office drivers (HP LaserJet) reject
          // marginType 'none' → "Invalid printer settings".
          margins: paper === 'a4' ? { marginType: 'default' } : { marginType: 'none' },
          copies: options.copies,
          ...(pageSize ? { pageSize } : {}),
          ...(deviceName === '' ? {} : { deviceName })
        },
        (success, failureReason) => {
          clearTimeout(timer)
          if (success) resolve()
          else reject(new Error(failureReason || 'the print job was not accepted'))
        }
      )
    })
  } finally {
    if (!window.isDestroyed()) window.destroy()
    rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * PRINT LABELS via the Windows printer DRIVER (GDI / Chromium), not RAW bytes.
 *
 * On this shop's Windows till, Winspool RAW (EPL or ZPL) comes out as hex garbage — either the
 * ZDesigner queue mangles passthrough, or the LP2824 is stuck in hex-dump mode. The ZDesigner
 * driver IS built to take a normal Windows print job and translate it; that is what Malgary's
 * Windows app effectively relies on. So on win32 we render the sticker HTML and silent-print it
 * at the label page size. macOS keeps RAW EPL (CUPS `lp -o raw`).
 */
export async function printLabelsViaDriver(
  html: string,
  deviceName: string,
  pageSizeMm: { widthMm: number; heightMm: number }
): Promise<void> {
  let name = deviceName.trim()
  if (name === '') {
    const auto = pickLabelPrinter(await listPrinters())
    if (!auto) {
      throw new AppError(
        ErrorCode.VALIDATION,
        'No label printer is set. Pick one in Settings → Printer, drawer & scanner (Label printer).',
        'labels.printerName is empty'
      )
    }
    name = auto.name
  }
  name = await resolvePrinterDeviceName(name)

  const devices = await listPrinters()
  const ranked = rankLabelPrinters(devices)
  const candidates: string[] = []
  const configured = devices.find((d) => d.name === name)
  if (configured && !looksLikeDeadPrinterPort(configured.portName, configured.portDescription)) {
    candidates.push(name)
  }
  for (const p of ranked) {
    if (!candidates.includes(p.name)) candidates.push(p.name)
  }

  let lastTechnical = ''
  const tried = new Set<string>()
  for (const candidate of candidates) {
    if (tried.has(candidate)) continue
    tried.add(candidate)
    try {
      await printHtml(html, {
        deviceName: candidate,
        copies: 1,
        pageSizeMm,
        paper: 'thermal'
      })
      log.info(
        `[printer] labels (HTML/driver) printed on ${candidate} @ ${pageSizeMm.widthMm}x${pageSizeMm.heightMm}mm`
      )
      return
    } catch (error) {
      lastTechnical = error instanceof Error ? error.message : String(error)
      log.warn(`[printer] label HTML print failed on ${candidate}: ${lastTechnical}`)
    }
  }

  throw new AppError(
    ErrorCode.UNKNOWN,
    `The labels did not print on ${name}. If the sticker shows hex digits (0-9 A-F), the Zebra is in hex-dump mode — turn it OFF, wait 5 seconds, turn it ON without holding the Feed button, then try again.`,
    lastTechnical
  )
}

/**
 * PRINT LABELS as RAW bytes (EPL2 / ZPL). Used on macOS (CUPS `lp -o raw`).
 * On Windows prefer printLabelsViaDriver — RAW often prints as hex through ZDesigner.
 */
export async function printLabelsEpl(
  eplJob: Buffer,
  deviceName: string
): Promise<void> {
  let name = deviceName.trim()
  if (name === '') {
    // Last chance: another POS may have left a Zebra queue on Windows while Settings is blank.
    const auto = pickLabelPrinter(await listPrinters())
    if (!auto) {
      throw new AppError(
        ErrorCode.VALIDATION,
        'No label printer is set. Pick one in Settings → Printer, drawer & scanner (Label printer), or leave it blank to save a PDF instead.',
        'labels.printerName is empty'
      )
    }
    name = auto.name
    log.info(`[printer] labels: Settings blank — auto-using label printer ${name}`)
  }
  if (eplJob.length === 0) {
    throw new AppError(
      ErrorCode.VALIDATION,
      'There is nothing to print on the label.',
      'empty EPL job'
    )
  }

  name = await resolvePrinterDeviceName(name)

  // Rank every Zebra/"Barcode Printer" queue — live USB ports first, dead virtual ports last.
  // Malgary often leaves "Barcode Printer" on the real USB001 while "ZDesigner LP 2824" sits on a
  // virtual USB port that accepts jobs and never prints.
  const devices = await listPrinters()
  const ranked = rankLabelPrinters(devices)
  const configured = devices.find((d) => d.name === name)
  const configuredIsDead = looksLikeDeadPrinterPort(
    configured?.portName,
    configured?.portDescription
  )
  const candidates: string[] = []
  // Honour an explicit live Settings choice first; skip a dead virtual queue so we don't "succeed"
  // with a stuck job and tell the cashier it printed.
  if (configured && !configuredIsDead) candidates.push(name)
  for (const p of ranked) {
    if (!candidates.includes(p.name)) candidates.push(p.name)
  }
  if (configured && configuredIsDead && !candidates.includes(name)) candidates.push(name)

  const tried = new Set<string>()
  let lastTechnical = ''
  for (const candidate of candidates) {
    if (tried.has(candidate)) continue
    tried.add(candidate)
    try {
      await sendRaw(eplJob, candidate)
      // Winspool "success" on a virtual USB port still leaves the job stuck — detect and fall through.
      if (process.platform === 'win32' && (await windowsLabelJobLooksStuck(candidate))) {
        log.warn(
          `[printer] labels accepted by ${candidate} but the job is stuck in the queue (dead port?) — trying next`
        )
        await windowsCancelPrinterJobs(candidate)
        lastTechnical = `job stuck on ${candidate}`
        continue
      }
      log.info(`[printer] labels (EPL ${eplJob.length} bytes) sent to ${candidate}`)
      return
    } catch (error) {
      if (error instanceof AppError && error.code === ErrorCode.VALIDATION) throw error
      lastTechnical = error instanceof Error ? error.message : String(error)
      log.warn(`[printer] labels failed on ${candidate}: ${lastTechnical}`)
    }
  }

  log.error(`[printer] labels DID NOT PRINT on ${name}: ${lastTechnical}`)
  throw new AppError(
    ErrorCode.UNKNOWN,
    `The labels did not print on ${name}. Check the printer is on, has labels loaded, and that Settings → Label printer shows the same name Windows lists under Printers & scanners.`,
    lastTechnical
  )
}

/**
 * HTML -> an A4 PDF buffer, for the reports the owner exports (services/reports-pdf.ts renders the
 * HTML). SAME hidden-window + temp-file + teardown as printHtml — a report file can carry embedded
 * content just as a receipt can, and loadURL('data:...') breaks on large HTML (trap #11), so it is
 * written to a FILE and loaded with loadFile. `javascript: false` because a report is markup with no
 * business running code, and there is no network at the till regardless (offline + CSP).
 *
 * Unlike printReceipt this DOES throw on failure: there is no committed sale to protect here, and the
 * caller (an owner clicking "Export to PDF") wants to be told plainly if it did not work. The window
 * and the temp directory are still torn down in `finally`, because this runs on demand and must not
 * leak a hidden window per export.
 */
export async function htmlToPdfBuffer(
  html: string,
  pageSize: 'A4' | 'Letter' | 'A5' = 'A4'
): Promise<Buffer> {
  const dir = mkdtempSync(join(printTempRoot(), 'pos-report-'))
  const file = join(dir, 'report.html')
  writeFileSync(file, html, 'utf8')

  const window = new BrowserWindow({
    show: false,
    webPreferences: {
      javascript: false,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  try {
    await window.loadFile(file)

    // printBackground so the header/total shading actually prints; the page size is the report's A4
    // default or, for an A4 invoice, whatever the shop set (Letter/A5); ~13mm margins so nothing is
    // clipped. The document's own CSS keeps the layout within this — no @page margin doubling, and no
    // fixed height that would add a trailing blank page.
    const pdf = await window.webContents.printToPDF({
      printBackground: true,
      pageSize,
      margins: PDF_MARGINS
    })

    log.info(`[pdf] rendered a ${pdf.length}-byte report`)
    return pdf
  } finally {
    if (!window.isDestroyed()) window.destroy()
    rmSync(dir, { recursive: true, force: true })
  }
}

/** A4 report margins, in inches (Electron's printToPDF unit) — about 13mm all round. */
const PDF_MARGINS = { marginType: 'custom', top: 0.5, bottom: 0.5, left: 0.5, right: 0.5 } as const

/**
 * The printers the OS can see — for the Settings dropdown, so the owner PICKS their printer instead of
 * typing its name and getting it subtly wrong.
 *
 * Needs a live webContents to ask, so it borrows the main window. Before the window exists there is
 * nobody to show the list to anyway.
 *
 * NO "is default" FLAG. Electron removed `isDefault` from its own PrinterInfo, and reconstructing it
 * from the platform-specific `options` bag would produce a flag that is right on Windows and wrong on
 * macOS. It is not needed: an EMPTY `printer.name` already means "use the system default", so the blank
 * entry in the dropdown IS the default printer.
 */
export async function listPrinters(): Promise<PrinterInfo[]> {
  const window = BrowserWindow.getAllWindows()[0]
  if (!window) return []

  const devices = await window.webContents.getPrintersAsync()
  const ports =
    process.platform === 'win32' ? await windowsPrinterPortMap().catch(() => new Map()) : new Map()

  return devices.map((device): PrinterInfo => {
    const port = ports.get(device.name)
    return {
      name: device.name,
      displayName: device.displayName || device.name,
      description: device.description,
      portName: port?.portName,
      portDescription: port?.portDescription,
      driverName: port?.driverName
    }
  })
}

/**
 * Windows-only: map queue name → port + driver.
 * Prefer live USB001 + Zebra LP2824-Z (ZPL) over ZDesigner on a virtual port (garbage RAW).
 */
async function windowsPrinterPortMap(): Promise<
  Map<string, { portName: string; portDescription: string; driverName: string }>
> {
  const script = `
$ErrorActionPreference = 'Stop'
$ports = @{}
Get-PrinterPort | ForEach-Object { $ports[$_.Name] = $_.Description }
Get-Printer | ForEach-Object {
  $desc = $ports[$_.PortName]
  if ($null -eq $desc) { $desc = '' }
  $driver = $_.DriverName
  if ($null -eq $driver) { $driver = '' }
  Write-Output ($_.Name + '|||' + $_.PortName + '|||' + $desc + '|||' + $driver)
}
`.trim()
  const dir = mkdtempSync(join(printTempRoot(), 'pos-ports-'))
  const scriptPath = join(dir, 'ports.ps1')
  writeFileSync(scriptPath, `\uFEFF${script}`, 'utf8')
  try {
    const stdout = await runCapture(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      10_000
    )
    const map = new Map<string, { portName: string; portDescription: string; driverName: string }>()
    for (const line of stdout.split(/\r?\n/)) {
      const parts = line.split('|||')
      if (parts.length < 4) continue
      const name = parts[0]!.trim()
      if (!name) continue
      map.set(name, {
        portName: parts[1]!.trim(),
        portDescription: parts[2]!.trim(),
        driverName: parts[3]!.trim()
      })
    }
    return map
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Like run(), but returns stdout (for port inventory). */
function runCapture(
  command: string,
  args: readonly string[],
  timeoutMs: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      [...args],
      { timeout: timeoutMs, windowsHide: true, encoding: 'utf8' },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(`${command} failed: ${String(stderr).trim() || error.message}`))
          return
        }
        resolve(String(stdout))
      }
    )
  })
}

/** True if the Windows queue still has a recent RAW job that never printed (dead virtual port). */
async function windowsLabelJobLooksStuck(printerName: string): Promise<boolean> {
  const script = `
$ErrorActionPreference = 'Stop'
Start-Sleep -Milliseconds 1200
$jobs = @(Get-PrintJob -PrinterName ${JSON.stringify(printerName)} -ErrorAction SilentlyContinue)
if ($jobs.Count -eq 0) { Write-Output 'clear'; exit 0 }
$stuck = $jobs | Where-Object { $_.PagesPrinted -eq 0 }
if (@($stuck).Count -gt 0) { Write-Output 'stuck'; exit 0 }
Write-Output 'clear'
`.trim()
  const dir = mkdtempSync(join(printTempRoot(), 'pos-jobcheck-'))
  const scriptPath = join(dir, 'check.ps1')
  writeFileSync(scriptPath, `\uFEFF${script}`, 'utf8')
  try {
    const stdout = await runCapture(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      8_000
    )
    return /\bstuck\b/i.test(stdout)
  } catch {
    return false
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

async function windowsCancelPrinterJobs(printerName: string): Promise<void> {
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
Get-PrintJob -PrinterName ${JSON.stringify(printerName)} | Remove-PrintJob -Confirm:$false
`.trim()
  const dir = mkdtempSync(join(printTempRoot(), 'pos-jobcancel-'))
  const scriptPath = join(dir, 'cancel.ps1')
  writeFileSync(scriptPath, `\uFEFF${script}`, 'utf8')
  try {
    await run(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      8_000
    )
  } catch {
    // best-effort
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * Map a Settings printer string to the `device.name` Chromium / Winspool actually accept.
 *
 * Windows often shows a friendlier `displayName` than the queue name; a shop that picks from our
 * dropdown is fine, but a name typed by hand (or copied from another PC) can be off by case or use
 * the display label. Prefer an exact `name` hit, then exact `displayName`, then case-insensitive.
 * If nothing matches, return the trimmed request unchanged so the OS error still names what we tried.
 */
export async function resolvePrinterDeviceName(requested: string): Promise<string> {
  const want = requested.trim()
  if (want === '') return ''

  const devices = await listPrinters()
  if (devices.length === 0) return want

  const exactName = devices.find((p) => p.name === want)
  if (exactName) return exactName.name

  const exactDisplay = devices.find((p) => p.displayName === want)
  if (exactDisplay) return exactDisplay.name

  const lower = want.toLowerCase()
  const loose = devices.find(
    (p) => p.name.toLowerCase() === lower || p.displayName.toLowerCase() === lower
  )
  if (loose) return loose.name

  return want
}

// ═════════════════════════════════════════════════════════════════════════════
// The cash drawer
// ═════════════════════════════════════════════════════════════════════════════

export type OpenDrawerOptions = {
  /** `drawer.kickCode`. */
  kickCode: string
  /** `printer.name`. The drawer hangs off the receipt printer. */
  printerName: string
}

/**
 * KICK THE DRAWER. NEVER THROWS — same reason as printReceipt: on a cash sale this runs *after* the
 * money is in the books, and a drawer that will not open must not roll a sale back.
 *
 * WHO is allowed to do this without a sale, and the fact that it is always audited, is the IPC layer's
 * business (`drawer.no_sale`) — not this file's. This file is the hardware.
 */
export async function openCashDrawer(options: OpenDrawerOptions): Promise<DrawerOutcome> {
  try {
    const bytes = parseKickCode(options.kickCode)
    const printerName = await resolvePrinterDeviceName(options.printerName.trim())
    await sendRaw(bytes, printerName)

    log.info('[drawer] kick code sent')
    return { opened: true, problem: null }
  } catch (error) {
    const technical = error instanceof Error ? error.message : String(error)
    log.error(`[drawer] DID NOT OPEN: ${technical}`)

    return {
      opened: false,
      // A bad kick code is the owner's typo and we can say exactly that. Anything else is the cable.
      problem:
        error instanceof AppError
          ? error.userMessage
          : 'The cash drawer did not open. Check it is plugged into the receipt printer and that the printer is switched on.'
    }
  }
}

/**
 * RAW BYTES TO THE PRINTER — the one thing Chromium cannot do for us.
 *
 * `webContents.print()` goes through the printer *driver*, which renders a page. ESC/POS / EPL is not
 * a page; it is a command to the firmware. So the bytes go to the OS spooler as a RAW job instead.
 *
 *   WINDOWS  Winspool `OpenPrinter` + `WritePrinter` with datatype RAW (then XPS_PASS for Type-4
 *            drivers). Uses the installed printer name from Settings — NO printer sharing, NO
 *            `copy /b \\localhost\…`. Sharing was the old route and a non-technical shop never gets
 *            that far; labels and the cash drawer simply never worked on Windows. (CLAUDE.md §2.)
 *
 *   macOS / Linux  `lp -o raw` — CUPS passes the bytes through untouched. An empty printer name uses
 *            the system default, which is why the drawer can be tested on the Mac at all.
 */
async function sendRaw(bytes: Buffer, printerName: string): Promise<void> {
  const dir = mkdtempSync(join(printTempRoot(), 'pos-raw-'))
  const file = join(dir, 'job.bin')
  writeFileSync(file, bytes)

  try {
    if (process.platform === 'win32') {
      if (printerName === '') {
        throw new AppError(
          ErrorCode.VALIDATION,
          'Please choose the printer in Settings → Printer, drawer & scanner (the one that is plugged in), then try again.',
          'a raw job on Windows needs an explicit printer name'
        )
      }
      await sendRawWindows(file, printerName)
    } else {
      const args =
        printerName === '' ? ['-o', 'raw', file] : ['-d', printerName, '-o', 'raw', file]
      await run('lp', args, RAW_TIMEOUT_MS)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/**
 * Build the Winspool PowerShell helper used by sendRawWindows.
 *
 * Exported for a regression test: the script MUST be ASCII-only. Windows PowerShell `-File` without
 * a BOM mis-parses UTF-8 punctuation (an em-dash became `�?"`) and the script dies before OpenPrinter
 * — so labels never leave the spooler queue even when the Zebra is online.
 */
export function buildWindowsRawPsScript(printerName: string, filePath: string): string {
  const psQuote = (value: string): string => `'${value.replace(/'/g, "''")}'`
  return `
$ErrorActionPreference = 'Stop'
Add-Type -Language CSharp -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class PosRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DocInfo {
    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
  }
  [DllImport("winspool.Drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern bool OpenPrinter(string name, out IntPtr hPrinter, IntPtr defaults);
  [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In] DocInfo di);
  [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int count, out int written);

  public static void Send(string printer, byte[] data, string dataType) {
    IntPtr hPrinter;
    if (!OpenPrinter(printer, out hPrinter, IntPtr.Zero))
      throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(), "OpenPrinter");
    try {
      var di = new DocInfo { pDocName = "Insha POS", pOutputFile = null, pDataType = dataType };
      if (!StartDocPrinter(hPrinter, 1, di))
        throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(), "StartDocPrinter");
      try {
        if (!StartPagePrinter(hPrinter))
          throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(), "StartPagePrinter");
        var handle = GCHandle.Alloc(data, GCHandleType.Pinned);
        try {
          int written;
          if (!WritePrinter(hPrinter, handle.AddrOfPinnedObject(), data.Length, out written))
            throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(), "WritePrinter");
          if (written != data.Length)
            throw new System.IO.IOException("The spooler took " + written + " of " + data.Length + " bytes.");
        } finally { handle.Free(); }
        EndPagePrinter(hPrinter);
      } finally { EndDocPrinter(hPrinter); }
    } finally { ClosePrinter(hPrinter); }
  }
}
"@
$printer = ${psQuote(printerName)}
$path = ${psQuote(filePath)}
$bytes = [System.IO.File]::ReadAllBytes($path)
$errors = @()
foreach ($dataType in @('RAW', 'XPS_PASS')) {
  try {
    [PosRawPrinter]::Send($printer, $bytes, $dataType)
    exit 0
  } catch {
    $errors += ($dataType + ': ' + $_.Exception.Message)
  }
}
Write-Error ("Raw print failed for " + $printer + " -- " + ($errors -join ' | '))
exit 1
`.trim()
}

/**
 * Windows RAW print via winspool — no share required.
 *
 * PowerShell + a tiny P/Invoke helper (no native npm module — the project path has spaces and
 * node-gyp is a known trap). Tries datatype `RAW` first; Type-4 / XPS Zebra drivers need
 * `XPS_PASS` or the job is accepted and then silently discarded.
 */
async function sendRawWindows(filePath: string, printerName: string): Promise<void> {
  const dir = mkdtempSync(join(printTempRoot(), 'pos-raw-ps-'))
  const scriptPath = join(dir, 'send-raw.ps1')
  // Always pass the real (non-8.3) path into PowerShell — short TEMP names with a trailing
  // ".RIA" segment have bitten Windows shops with dotted usernames.
  let resolvedFile = filePath
  try {
    resolvedFile = realpathSync(filePath)
  } catch {
    resolvedFile = filePath
  }
  const script = buildWindowsRawPsScript(printerName, resolvedFile)

  try {
    // UTF-8 BOM so Windows PowerShell `-File` reads the script correctly on non-ASCII paths too.
    writeFileSync(scriptPath, `\uFEFF${script}`, 'utf8')
    await run(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      RAW_TIMEOUT_MS
    )
  } catch (error) {
    const technical = error instanceof Error ? error.message : String(error)
    throw new AppError(
      ErrorCode.UNKNOWN,
      `Could not send the job to "${printerName}". Open Settings → Printer, drawer & scanner, pick that printer from the list (it must match the name Windows shows under Printers & scanners), make sure it is switched on, then try again.`,
      technical
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** execFile, promisified, with a timeout — a hung spooler must not hang the till. */
function run(
  command: string,
  args: readonly string[],
  timeoutMs: number = DRAWER_TIMEOUT_MS
): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      [...args],
      { timeout: timeoutMs, windowsHide: true },
      (error, _stdout, stderr) => {
        if (error) {
          reject(new Error(`${command} failed: ${stderr.trim() || error.message}`))
          return
        }
        resolve()
      }
    )
  })
}
