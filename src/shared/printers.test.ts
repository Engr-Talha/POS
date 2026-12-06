import { describe, it, expect } from 'vitest'
import {
  looksLikeLabelPrinter,
  looksLikeVirtualPrinter,
  isUsableOfficePrinter,
  pickLabelPrinter,
  pickOfficePrinter,
  shouldRepickOfficePrinter
} from './printers'

/**
 * REGRESSION — Windows shops with Malgary (or similar) POS installed.
 *
 * The OS list is full of OneNote / Print-to-PDF / XPS / Fax plus a second Zebra queue named
 * "Barcode Printer". Auto-picking the first non-Zebra name sent A4 invoices to a virtual queue
 * (hang or "Invalid printer settings"), and "Barcode Printer" was wrongly treated as an office
 * printer. Mac lists are cleaner, so the same build worked there.
 */
describe('looksLikeLabelPrinter', () => {
  it('recognises Zebra / ZDesigner queues', () => {
    expect(looksLikeLabelPrinter('ZDesigner LP 2824')).toBe(true)
    expect(looksLikeLabelPrinter('Zebra GC420t')).toBe(true)
  })

  it('recognises Malgary-style "Barcode Printer" aliases as label printers', () => {
    expect(looksLikeLabelPrinter('Barcode Printer')).toBe(true)
    expect(looksLikeLabelPrinter('barcode printer')).toBe(true)
  })

  it('does not treat an HP LaserJet as a label printer', () => {
    expect(looksLikeLabelPrinter('HP LaserJet 3055 UPD PCL 6')).toBe(false)
  })
})

describe('looksLikeVirtualPrinter', () => {
  it('flags the Windows soft printers that hang silent Chromium print', () => {
    expect(looksLikeVirtualPrinter('Microsoft Print to PDF')).toBe(true)
    expect(looksLikeVirtualPrinter('Send To OneNote 16')).toBe(true)
    expect(looksLikeVirtualPrinter('OneNote for Windows 10')).toBe(true)
    expect(looksLikeVirtualPrinter('Microsoft XPS Document Writer')).toBe(true)
    expect(looksLikeVirtualPrinter('Fax')).toBe(true)
    expect(looksLikeVirtualPrinter('AnyDesk Printer')).toBe(true)
  })

  it('does not flag a real HP or Zebra', () => {
    expect(looksLikeVirtualPrinter('HP LaserJet 3055 UPD PCL 6')).toBe(false)
    expect(looksLikeVirtualPrinter('ZDesigner LP 2824')).toBe(false)
  })
})

describe('pickOfficePrinter / pickLabelPrinter', () => {
  const windowsShop = [
    { name: 'ZDesigner LP 2824', displayName: 'ZDesigner LP 2824' },
    { name: 'Send To OneNote 16', displayName: 'Send To OneNote 16' },
    { name: 'OneNote for Windows 10', displayName: 'OneNote for Windows 10' },
    { name: 'Microsoft XPS Document Writer', displayName: 'Microsoft XPS Document Writer' },
    { name: 'Microsoft Print to PDF', displayName: 'Microsoft Print to PDF' },
    { name: 'HP LaserJet 3055 UPD PCL 6', displayName: 'HP LaserJet 3055 UPD PCL 6' },
    { name: 'Fax', displayName: 'Fax' },
    { name: 'Barcode Printer', displayName: 'Barcode Printer' },
    { name: 'AnyDesk Printer', displayName: 'AnyDesk Printer' }
  ]

  it('picks the HP for A4, never OneNote / PDF / Barcode Printer', () => {
    const pick = pickOfficePrinter(windowsShop)
    expect(pick?.name).toBe('HP LaserJet 3055 UPD PCL 6')
  })

  it('prefers the Malgary "Barcode Printer" on a live USB port over ZDesigner on a dead virtual port', () => {
    const withPorts = [
      {
        name: 'ZDesigner LP 2824',
        displayName: 'ZDesigner LP 2824',
        portName: 'USB002',
        portDescription: 'Virtual printer port for USB'
      },
      {
        name: 'Barcode Printer',
        displayName: 'Barcode Printer',
        portName: 'USB001',
        portDescription: 'Zebra LP2824'
      }
    ]
    expect(pickLabelPrinter(withPorts)?.name).toBe('Barcode Printer')
  })

  it('still prefers ZDesigner when both queues look live', () => {
    const bothLive = [
      {
        name: 'ZDesigner LP 2824',
        displayName: 'ZDesigner LP 2824',
        portName: 'USB002',
        portDescription: 'Zebra LP2824'
      },
      {
        name: 'Barcode Printer',
        displayName: 'Barcode Printer',
        portName: 'USB001',
        portDescription: 'Zebra LP2824'
      }
    ]
    expect(pickLabelPrinter(bothLive)?.name).toBe('ZDesigner LP 2824')
  })

  it('returns null for office pick when only Zebra + virtual queues exist', () => {
    expect(
      pickOfficePrinter([
        { name: 'ZDesigner LP 2824', displayName: 'ZDesigner LP 2824' },
        { name: 'Microsoft Print to PDF', displayName: 'Microsoft Print to PDF' },
        { name: 'Barcode Printer', displayName: 'Barcode Printer' }
      ])
    ).toBeNull()
  })

  it('marks Barcode Printer and OneNote as not usable office printers', () => {
    expect(isUsableOfficePrinter({ name: 'Barcode Printer' })).toBe(false)
    expect(isUsableOfficePrinter({ name: 'Send To OneNote 16' })).toBe(false)
    expect(isUsableOfficePrinter({ name: 'HP LaserJet 3055 UPD PCL 6' })).toBe(true)
  })
})

describe('shouldRepickOfficePrinter', () => {
  it('heals a Settings value that was auto-filled with a virtual or label queue', () => {
    expect(shouldRepickOfficePrinter('Microsoft Print to PDF')).toBe(true)
    expect(shouldRepickOfficePrinter('Barcode Printer')).toBe(true)
    expect(shouldRepickOfficePrinter('ZDesigner LP 2824')).toBe(true)
    expect(shouldRepickOfficePrinter('HP LaserJet 3055 UPD PCL 6')).toBe(false)
    expect(shouldRepickOfficePrinter('')).toBe(false)
  })
})
