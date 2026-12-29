// The announcement bar from Admin → تنظیمات, or null when it is off / has no text.
// Shared by the bar itself and by the home page, which has to sit below it.
export function activeAnnouncement(settings) {
  const b = settings?.announcementBar
  return b?.isActive && (b.text || '').trim() ? { ...b, text: b.text.trim() } : null
}
