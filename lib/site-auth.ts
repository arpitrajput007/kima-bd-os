import { createHmac } from 'node:crypto'

export const SESSION_COOKIE = 'kima_session'
export const INTERNAL_HEADER = 'x-site-token'

// Derived from the password, so changing SITE_PASSWORD signs everyone out.
export function siteToken(): string | null {
  const password = process.env.SITE_PASSWORD
  return password ? createHmac('sha256', password).update('kima-bd-site').digest('hex') : null
}

// Server routes that call this app's own API must send these to pass the proxy.
export function internalHeaders(): Record<string, string> {
  const token = siteToken()
  return token ? { [INTERNAL_HEADER]: token } : {}
}
