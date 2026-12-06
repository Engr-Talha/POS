import { describe, it, expect } from 'vitest'
import { renderLabelsZpl } from './zpl-label'

describe('ZPL label jobs (Windows Zebra / Malgary)', () => {
  it('emits ^XA/^XZ and a Code 128 field for alphanumeric SKUs', () => {
    const buf = renderLabelsZpl(
      [{ name: 'R2045 LYNIX C IOS RONIN CABLE', barcode: 'R2045', price: 59_900 }],
      {
        perRow: 1,
        widthMm: 63,
        heightMm: 30,
        showPrice: true,
        currencySymbol: 'Rs',
        codeStyle: 'barcode',
        shopName: 'F.T.RIAZ TRADERSS'
      }
    )
    const text = buf.toString('ascii')
    expect(text).toContain('^XA')
    expect(text).toContain('^XZ')
    expect(text).toContain('^BCN,')
    expect(text).toContain('^FDR2045^FS')
    expect(text).toContain('F.T.RIAZ TRADERSS')
    expect(text).toContain('R2045 LYNIX')
    expect(text).toMatch(/Rs\s*599\.00/)
    // No EPL markers — those print as garbage on this Windows driver.
    expect(text).not.toMatch(/(^|\r\n)N\r\n/)
    expect(text).not.toContain('GW')
  })

  it('prints one ^XZ per label', () => {
    const buf = renderLabelsZpl(
      [
        { name: 'A', barcode: 'A1' },
        { name: 'B', barcode: 'B2' }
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
    expect(buf.toString('ascii').match(/\^XZ/g)?.length).toBe(2)
  })
})
