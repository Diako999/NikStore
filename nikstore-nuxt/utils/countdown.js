// Splits the time left until `end` for the special-offer countdown. null = no end time set.
export function timeLeft(end, now) {
  if (!end) return null
  const ms = Math.max(0, new Date(end).getTime() - now)
  const total = Math.floor(ms / 1000)
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    over: ms === 0,
  }
}
