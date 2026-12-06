import { describe, it, expect } from 'vitest'
import { pack1dGwBitmap, packGwBitmap, renderLabelsEpl } from './epl-label'
import { code128Modules } from './label'
import { encodeQrModules } from './qr'

describe('EPL2 label jobs (Zebra LP2824)', () => {
  it('packs a QR into a GW bitmap with byte-aligned rows', () => {
    const modules = encodeQrModules('2000000000123')
    const { widthBytes, height, data } = packGwBitmap(modules, 3, 2)
    expect(widthBytes).toBeGreaterThan(0)
    expect(height).toBe((modules.length + 4) * 3)
    expect(data.length).toBe(widthBytes * height)
    // At least some black dots (finder patterns).
    expect(data.some((b) => b !== 0)).toBe(true)
  })

  it('emits N/q/Q/P1 and the EAN digits for a barcode+QR sticker', () => {
    const code = '5901234123457'
    const buf = renderLabelsEpl(
      [{ name: '5C Battery', barcode: code, price: 19_900, sku: '5C' }],
      {
        perRow: 1,
        widthMm: 50,
        heightMm: 25,
        showPrice: true,
        currencySymbol: 'Rs',
        codeStyle: 'both',
        shopName: 'MALGARY LABS'
      }
    )
    const asText = buf.toString('latin1')
    expect(asText).toContain('N\r\n')
    expect(asText).toContain('P1\r\n')
    expect(asText).toContain(`"${code}"`)
    expect(asText).toContain('E30') // EAN-13
    expect(asText).toContain('GW') // QR graphic
    expect(asText).toContain('5C BATTERY')
    expect(asText).toContain('MALGARY LABS')
  })

  it('uses native Code 128 (1B) for alphanumeric codes so Windows RAW does not mangle GW binary', () => {
    const buf = renderLabelsEpl(
      [{ name: 'Y91 BF3 BATTERY FIX', barcode: 'F0104006' }],
      {
        perRow: 1,
        widthMm: 50,
        heightMm: 25,
        showPrice: false,
        currencySymbol: 'Rs',
        codeStyle: 'barcode',
        shopName: 'F.T.RIAZ TRADERSS'
      }
    )
    const asText = buf.toString('latin1')
    expect(asText).toContain('F.T.RIAZ TRADERSS')
    expect(asText).toContain('Y91 BF3 BATTERY FIX')
    // Pure ASCII EPL — no GW binary (that printed as "foreign language" garbage on Winspool).
    expect(asText).toContain('1B,')
    expect(asText).toContain('"F0104006"')
    expect(asText).not.toMatch(/(?<![A-Z])GW\d/)
    expect(asText).not.toMatch(/PKR|Rs\.|0\.00/)
  })

  it('still uses native EAN-13 (E30) for 13-digit codes', () => {
    const buf = renderLabelsEpl(
      [{ name: 'Basmati Rice 1kg', barcode: '8964000000028' }],
      {
        perRow: 1,
        widthMm: 50,
        heightMm: 25,
        showPrice: false,
        currencySymbol: 'Rs',
        codeStyle: 'barcode'
      }
    )
    const asText = buf.toString('latin1')
    expect(asText).toContain('E30')
    expect(asText).toContain('"8964000000028"')
  })

  it('omits the price line when showPrice is false', () => {
    const buf = renderLabelsEpl(
      [{ name: 'Widget', barcode: '5901234123457', price: 12_500 }],
      {
        perRow: 1,
        widthMm: 50,
        heightMm: 25,
        showPrice: false,
        currencySymbol: 'Rs',
        codeStyle: 'barcode'
      }
    )
    expect(buf.toString('latin1')).not.toContain('125.00')
  })

  it('prints one P1 per label when several are requested', () => {
    const buf = renderLabelsEpl(
      [
        { name: 'A', barcode: '5901234123457' },
        { name: 'B', barcode: '5901234123457' },
        { name: 'C', barcode: '5901234123457' }
      ],
      {
        perRow: 1,
        widthMm: 50,
        heightMm: 25,
        showPrice: false,
        currencySymbol: 'Rs',
        codeStyle: 'barcode'
      }
    )
    expect(buf.toString('latin1').match(/P1\r\n/g)?.length).toBe(3)
  })
})
