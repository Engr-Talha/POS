import { describe, it, expect } from 'vitest'
import { encodeQrModules, qrSvg } from './qr'

describe('QR encoder — scannable SVG for product labels', () => {
  it('fits a 13-digit EAN into version 1 (21×21) with finders at the corners', () => {
    const modules = encodeQrModules('5901234123457')
    expect(modules).toHaveLength(21)
    expect(modules[0]).toHaveLength(21)

    // Finder centres are dark.
    expect(modules[3]![3]).toBe(true)
    expect(modules[3]![17]).toBe(true)
    expect(modules[17]![3]).toBe(true)

    // Quiet-zone neighbours outside finders stay light at the very corners of the data area —
    // the top-left finder occupies 0..6, so module (0,0) is the finder outer ring (dark).
    expect(modules[0]![0]).toBe(true)
  })

  it('renders an inline SVG with no network URL and no box-shadow', () => {
    const svg = qrSvg('2000000000123')
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('<rect')
    expect(/box-shadow\s*:/.test(svg)).toBe(false)

    const withoutNs = svg.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')
    expect(/https?:\/\//.test(withoutNs)).toBe(false)
  })

  it('refuses a payload that will not fit versions 1–10', () => {
    const huge = 'x'.repeat(400)
    expect(() => encodeQrModules(huge)).toThrow(/too long/i)
  })
})
