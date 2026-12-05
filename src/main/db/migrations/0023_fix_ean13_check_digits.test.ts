import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { makeTestDb, type TestDb } from '../testkit'
import type { DB } from '../index'
import { migration0023 } from './0023_fix_ean13_check_digits'
import * as catalog from '../../services/catalog'
import * as sales from '../../services/sales'

/**
 * The Basmati / Zebra bug: an invalid stored check digit prints as the CORRECTED digit, the scanner
 * returns that corrected number, and the till says the catalogue has nothing. Migration 0023 rewrites
 * the stored rows so print and scan agree again.
 */
describe('migration 0023 — fix EAN-13 check digits', () => {
  let t: TestDb

  beforeEach(() => {
    t = makeTestDb({ withSeed: true })
  })

  afterEach(() => t.cleanup())

  function uomId(db: DB): number {
    return db
      .prepare(`SELECT id FROM lookups WHERE list_key = 'uom' AND code = 'pcs'`)
      .pluck()
      .get() as number
  }

  function insertProduct(db: DB, name: string): number {
    const now = new Date().toISOString()
    return Number(
      db
        .prepare(
          `INSERT INTO products
             (sku, name, sale_uom_id, cost_price, retail_price, wholesale_price,
              created_at, updated_at)
           VALUES (?, ?, ?, 0, 10000, 0, ?, ?)`
        )
        .run(`SKU-${name}-${Math.random().toString(36).slice(2, 8)}`, name, uomId(db), now, now)
        .lastInsertRowid
    )
  }

  function insertBarcodeRaw(productId: number, barcode: string, isPrimary: number): number {
    return Number(
      t.db
        .prepare(
          `INSERT INTO product_barcodes (product_id, barcode, is_primary, created_at)
           VALUES (?, ?, ?, ?)`
        )
        .run(productId, barcode, isPrimary, new Date().toISOString()).lastInsertRowid
    )
  }

  it('rewrites a free invalid EAN-13 to its valid check digit', () => {
    const id = insertProduct(t.db, 'Basmati Rice 1kg')
    insertBarcodeRaw(id, '8964000000028', 1) // should end in 1

    migration0023.up(t.db)

    const stored = t.db
      .prepare('SELECT barcode FROM product_barcodes WHERE product_id = ?')
      .pluck()
      .get(id) as string
    expect(stored).toBe('8964000000021')
    expect(sales.scanBarcode(t.db, '8964000000021')?.productId).toBe(id)
    // Even the old (wrong) digits still resolve — normalizeBarcode rewrites them on lookup.
    expect(sales.scanBarcode(t.db, '8964000000028')?.productId).toBe(id)
  })

  it('steals a non-primary corrected form from another product (the stray secondary case)', () => {
    const basmati = insertProduct(t.db, 'Basmati')
    const battery = insertProduct(t.db, '5C Battery')
    insertBarcodeRaw(basmati, '8964000000028', 1) // invalid primary
    insertBarcodeRaw(battery, 'BL5C', 1)
    insertBarcodeRaw(battery, '8964000000021', 0) // valid form, wrongly parked as secondary

    migration0023.up(t.db)

    expect(catalog.findProductByBarcode(t.db, '8964000000021')?.product.id).toBe(basmati)
    expect(catalog.findProductByBarcode(t.db, 'BL5C')?.product.id).toBe(battery)
    const batteryCodes = t.db
      .prepare('SELECT barcode FROM product_barcodes WHERE product_id = ?')
      .pluck()
      .all(battery) as string[]
    expect(batteryCodes).toEqual(['BL5C'])
  })

  it('drops an invalid duplicate when the same product already has the valid form', () => {
    const id = insertProduct(t.db, 'Soap')
    insertBarcodeRaw(id, '8964000000021', 1)
    insertBarcodeRaw(id, '8964000000028', 0)

    migration0023.up(t.db)

    const codes = t.db
      .prepare('SELECT barcode FROM product_barcodes WHERE product_id = ? ORDER BY barcode')
      .pluck()
      .all(id) as string[]
    expect(codes).toEqual(['8964000000021'])
  })

  it('does not steal another product\'s PRIMARY barcode', () => {
    const a = insertProduct(t.db, 'A')
    const b = insertProduct(t.db, 'B')
    insertBarcodeRaw(a, '8964000000028', 1)
    insertBarcodeRaw(b, '8964000000021', 1) // valid form is B's primary — leave it

    migration0023.up(t.db)

    expect(
      t.db.prepare('SELECT barcode FROM product_barcodes WHERE product_id = ?').pluck().get(a)
    ).toBe('8964000000028')
    expect(
      t.db.prepare('SELECT barcode FROM product_barcodes WHERE product_id = ?').pluck().get(b)
    ).toBe('8964000000021')
  })
})
