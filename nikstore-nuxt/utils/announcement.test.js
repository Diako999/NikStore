import { describe, expect, it } from 'vitest'
import { activeAnnouncement } from './announcement'

describe('activeAnnouncement', () => {
  it('returns the trimmed bar when it is on and has text', () => {
    expect(activeAnnouncement({ announcementBar: { isActive: true, text: '  سلام ' } })).toMatchObject({ text: 'سلام' })
  })
  it.each([
    [{ announcementBar: { isActive: false, text: 'x' } }],
    [{ announcementBar: { isActive: true, text: '   ' } }],
    [{}],
    [undefined],
  ])('is null otherwise (%j)', (settings) => {
    expect(activeAnnouncement(settings)).toBeNull()
  })
})
