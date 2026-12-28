// Shapes the visitor numbers from GET /analytics/admin/visits for the dashboard chart.

/** Bars for the chart: height is a share (0-100) of the busiest day; a day with visitors is never invisible. */
export function chartBars(daily = []) {
  const max = Math.max(0, ...daily.map((d) => d.visitors || 0))
  return daily.map((d) => ({
    day: d.day,
    visitors: d.visitors || 0,
    views: d.views || 0,
    height: max ? Math.max(d.visitors ? 4 : 0, Math.round(((d.visitors || 0) / max) * 100)) : 0,
  }))
}

/** "+25٪" / "−10٪" versus the day before, or '' when there is nothing to compare with. */
export function changeVsYesterday(today = 0, yesterday = 0) {
  if (!yesterday) return ''
  const pct = Math.round(((today - yesterday) / yesterday) * 100)
  if (pct === 0) return '٪۰'
  const digits = Math.abs(pct).toLocaleString('fa-IR')
  return `${pct > 0 ? '+' : '−'}${digits}٪`
}

/** Jalali day label for a "YYYY-MM-DD" day (noon avoids any timezone date shift). */
export function dayLabel(day, options = { month: 'short', day: 'numeric' }) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('fa-IR', { ...options, timeZone: 'UTC' })
}
