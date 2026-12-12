/**
 * Helpers for the links Supabase puts in auth emails (sign-up confirmation,
 * password reset). Kept free of Next.js and Supabase imports so they can be
 * unit tested.
 */

export const DEFAULT_AFTER_AUTH_PATH = '/feed'

/**
 * Only allow redirects to a path on this site. Anything else (absolute URLs,
 * protocol-relative `//evil.test`, backslash tricks) falls back to the feed,
 * so the `next` parameter in an email link can't be used as an open redirect.
 */
export function safeNextPath(next: string | null | undefined, fallback = DEFAULT_AFTER_AUTH_PATH): string {
  if (!next) return fallback
  if (!next.startsWith('/')) return fallback
  if (next.startsWith('//') || next.startsWith('/\\')) return fallback
  if (/[\u0000-\u001f]/.test(next)) return fallback
  return next
}

/** The origin that auth emails should link back to. */
export function authRedirectOrigin(windowOrigin: string, configuredSiteUrl?: string): string {
  const configured = configuredSiteUrl?.trim().replace(/\/+$/, '')
  return configured || windowOrigin
}

/** Build the link Supabase should send people to after they click an email. */
export function authCallbackUrl(origin: string, next: string): string {
  return `${origin}/auth/callback?next=${encodeURIComponent(safeNextPath(next))}`
}

const EMAIL_OTP_TYPES = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'] as const
export type EmailLinkType = (typeof EMAIL_OTP_TYPES)[number]

export function parseEmailLinkType(type: string | null): EmailLinkType | null {
  return (EMAIL_OTP_TYPES as readonly string[]).includes(type ?? '') ? (type as EmailLinkType) : null
}

/**
 * Turn Supabase auth errors into something a person can act on. The raw
 * messages ("email rate limit exceeded", "Error sending recovery email") give
 * no hint that the fix is to wait or to configure SMTP.
 */
export function friendlyAuthError(message: string | null | undefined): string {
  const text = (message || '').trim()
  const lower = text.toLowerCase()
  if (!text) return 'Something went wrong. Please try again.'
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('over_email_send_rate_limit')) {
    return 'Too many emails have been requested. Please wait a few minutes and try again.'
  }
  if (lower.includes('for security purposes, you can only request this after')) {
    return text
  }
  if (lower.includes('error sending') || lower.includes('smtp')) {
    return 'We could not send the email right now. Please try again in a few minutes.'
  }
  if (lower.includes('expired') || lower.includes('otp_expired') || lower.includes('invalid or has expired')) {
    return 'This link has expired or was already used. Please request a new one.'
  }
  if (lower.includes('code verifier') || lower.includes('code_verifier') || lower.includes('auth session missing')) {
    return 'Open the link in the same browser you requested it from, or request a new one.'
  }
  return text
}
