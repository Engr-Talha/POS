import type { Migration } from './index'

/**
 * The Item Detail price chain lets the shopkeeper type a SUPPLIER PRICE and a DISCOUNT %. Only the
 * resulting unit cost was saved on the product. On reopen the form rebuilt supplier price from that
 * cost and forced discount to 0% — so "Rs 100 less 10%" came back as "Rs 90 less 0%".
 *
 * These two columns remember what was typed. They are NOT the weighted-average cost (that stays
 * cost_price) and they are NOT a supplier link (that stays product_suppliers). Catalogue memory only.
 *
 * Backfill: copy cost_price into list_supplier_price so existing items at least reopen with the
 * number they already show as unit cost (discount stays 0 — we never stored the original %).
 */
export const migration0022: Migration = {
  version: 22,
  name: 'list_supplier_price_and_discount',
  up(db) {
    db.exec(`
      ALTER TABLE products ADD COLUMN list_supplier_price INTEGER NOT NULL DEFAULT 0
        CHECK (list_supplier_price >= 0);
      ALTER TABLE products ADD COLUMN list_discount_bp INTEGER NOT NULL DEFAULT 0
        CHECK (list_discount_bp >= 0 AND list_discount_bp <= 10000);
    `)

    db.prepare(
      `UPDATE products
          SET list_supplier_price = cost_price
        WHERE cost_price > 0 AND list_supplier_price = 0`
    ).run()
  }
}
