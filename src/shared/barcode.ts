/**
 * ONE definition of "what did the scanner really mean", used EVERYWHERE a barcode is stored or looked
 * up — the product form, `addBarcode`, `findProductByBarcode`, the Sell screen, the Excel importer.
 *
 * WHY THIS EXISTS. A barcode has to be normalised the SAME way when it goes in as when it is searched,
 * or a product created by a scan will not ring up at the till. That bug was real: the product form and
 * `addBarcode` stored the code raw, while the Sell screen stripped a configured prefix before looking
 * up — so a Code-128 item scanned in as `]C19200108` was stored as `]C19200108` and searched for as
 * `9200108`, and never matched. Store and lookup now both call `normalizeBarcode`, so they cannot drift.
 *
 * ── AIM SYMBOLOGY IDENTIFIERS ───────────────────────────────────────────────────────────────────────
 * Many scanners can be set to prepend a 3-character "AIM identifier" announcing the barcode TYPE:
 *   ]C1  Code 128      ]E0  EAN-13 / UPC-A     ]E4  EAN-8      ]d2  Data Matrix     ]Q1  QR
 * The format is fixed: `]` + one LETTER + one DIGIT. It is metadata about the symbology, never part of
 * the article number, so it is stripped. A shop should not have to find the config barcode in a scanner
 * manual to make the till work — the app removes it whatever type the item is, with no setting to set.
 * (The per-shop `scanner.prefix`/`scanner.suffix` settings still exist for the ODD scanner that wraps a
 * code in something non-standard; this handles the standard case for free, and runs first.)
 *
 * ── EAN-13 CHECK DIGITS ─────────────────────────────────────────────────────────────────────────────
 * A 13-digit numeric code is treated as EAN-13 (the label printer encodes it with native E30, and
 * scanners validate the mod-10 check digit). An INVALID stored check digit is a silent disaster:
 * Zebra firmware rewrites the 13th digit when it prints, the scanner returns the CORRECTED code, and
 * the till looks up a number that was never filed — "Nothing in the catalogue has the barcode…".
 * So every 13-digit numeric code is rewritten to its valid check digit on the way in AND on lookup.
 * Idempotent on already-valid codes. Non-13-digit codes (SKU stickers, Code 128) are left alone.
 *
 * ── THE GUARD THAT KEEPS IT SAFE ────────────────────────────────────────────────────────────────────
 * A real barcode CAN start with `]`. So we strip ONLY a well-formed 3-char AIM identifier, and ONLY when
 * something is left after it — never turning a genuine code into an empty string. Anything that does not
 * match the exact `]`-letter-digit shape is left completely untouched.
 */

/** `]` followed by exactly one ASCII letter and one digit, at the very start. */
const AIM_IDENTIFIER = /^\][A-Za-z][0-9]/

/**
 * Standard EAN-13 / GTIN mod-10 check digit for a 12-digit payload.
 * Positions left-to-right are weighted 1,3,1,3,… — the same algorithm every scanner uses.
 */
export function ean13CheckDigit(payload12: string): number {
  if (!/^\d{12}$/.test(payload12)) {
    throw new Error(`ean13CheckDigit expects exactly 12 digits, got "${payload12}"`)
  }
  let sum = 0
  for (let i = 0; i < 12; i++) {
    const digit = payload12.charCodeAt(i) - 48
    sum += i % 2 === 0 ? digit : digit * 3
  }
  return (10 - (sum % 10)) % 10
}

/** 12-digit payload → valid 13-digit EAN-13. */
export function ean13FromPayload12(payload12: string): string {
  return payload12 + String(ean13CheckDigit(payload12))
}

/**
 * If `code` is exactly 13 ASCII digits, rewrite the check digit so the code is a valid EAN-13.
 * Otherwise return it unchanged. Idempotent on already-valid EAN-13s.
 */
export function canonicalizeEan13(code: string): string {
  if (!/^\d{13}$/.test(code)) return code
  return ean13FromPayload12(code.slice(0, 12))
}

/**
 * Trim, strip a leading AIM symbology identifier if present, then canonicalize a 13-digit EAN-13
 * check digit. Idempotent: normalising an already-clean code returns it unchanged.
 */
export function normalizeBarcode(raw: string): string {
  const trimmed = raw.trim()
  let code = trimmed
  if (AIM_IDENTIFIER.test(trimmed) && trimmed.length > 3) {
    code = trimmed.slice(3)
  }
  return canonicalizeEan13(code)
}
