import type { Migration } from './index'
import { canonicalizeEan13 } from '../../../shared/barcode'

/**
 * Repair EAN-13 barcodes whose stored check digit is wrong.
 *
 * WHY. Seed / import data often carried 13-digit codes with a bad 13th digit (e.g. Basmati
 * `8964000000028` — the real check digit is `1`). The Zebra EPL `E30` command reprints the CORRECTED
 * digit on the sticker. The scanner then returns that corrected number, the till looks it up, and
 * nothing matches — "Nothing in the catalogue has the barcode…". Labels the app itself printed
 * became unscannable against the catalogue that generated them.
 *
 * RULES (collision-safe):
 *  1. Invalid → free corrected form: UPDATE in place.
 *  2. Corrected form already on the SAME product: drop the invalid duplicate row.
 *  3. Corrected form on ANOTHER product as a non-primary: the invalid row was almost certainly the
 *     real primary that labels were printed from — steal the corrected form (delete the other
 *     secondary, rewrite ours). That is the Basmati `…028` / stray `…021` on 5C Battery case.
 *  4. Corrected form is primary on another product: leave the invalid row alone (manual fix) — we
 *     must not silently reassign a primary label that another item is already selling under.
 */
export const migration0023: Migration = {
  version: 23,
  name: 'fix_ean13_check_digits',
  up(db) {
    const rows = db
      .prepare(
        `SELECT id, product_id, barcode, is_primary
           FROM product_barcodes
          WHERE barcode GLOB '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'`
      )
      .all() as Array<{ id: number; product_id: number; barcode: string; is_primary: number }>

    const findByBarcode = db.prepare(
      `SELECT id, product_id, is_primary FROM product_barcodes WHERE barcode = ?`
    )
    const updateBarcode = db.prepare(`UPDATE product_barcodes SET barcode = ? WHERE id = ?`)
    const deleteRow = db.prepare(`DELETE FROM product_barcodes WHERE id = ?`)

    for (const row of rows) {
      const canonical = canonicalizeEan13(row.barcode)
      if (canonical === row.barcode) continue

      const clash = findByBarcode.get(canonical) as
        | { id: number; product_id: number; is_primary: number }
        | undefined

      if (clash == null) {
        updateBarcode.run(canonical, row.id)
        continue
      }

      if (clash.product_id === row.product_id) {
        // Same item already carries the valid form — drop the broken duplicate.
        deleteRow.run(row.id)
        continue
      }

      if (clash.is_primary === 0) {
        // Another item holds the corrected code as a secondary (often a mis-filed scan of OUR label).
        // Steal it so stickers printed from our primary keep ringing us up.
        deleteRow.run(clash.id)
        updateBarcode.run(canonical, row.id)
        continue
      }

      // Corrected form is someone else's PRIMARY — do not steal. Leave the invalid row; the owner
      // must fix it by hand (or re-generate). normalizeBarcode on new writes prevents fresh damage.
    }
  }
}
