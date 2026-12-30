// A push subscription's `endpoint` is a URL the *server* later POSTs to. Accepting any https URL
// would let a signed-in user aim the server at arbitrary hosts (SSRF), so only the real browser
// push services are allowed: Chrome/Edge/Samsung/Opera (FCM), Firefox, Safari and Windows (WNS).
const HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com'];
const SUFFIXES = [
  '.push.services.mozilla.com',
  '.push.apple.com',
  '.notify.windows.com',
];

export function isPushEndpoint(value: unknown): boolean {
  if (typeof value !== 'string' || value.length > 1024) return false;
  try {
    const u = new URL(value);
    const host = u.hostname.toLowerCase();
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      u.port === '' &&
      (HOSTS.includes(host) || SUFFIXES.some((s) => host.endsWith(s)))
    );
  } catch {
    return false;
  }
}
