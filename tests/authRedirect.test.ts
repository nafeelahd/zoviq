import { describe, expect, it } from 'vitest'
import {
  authCallbackUrl,
  authRedirectOrigin,
  friendlyAuthError,
  parseEmailLinkType,
  safeNextPath,
} from '@/lib/authRedirect'

describe('safeNextPath', () => {
  it('keeps paths on this site', () => {
    expect(safeNextPath('/auth/reset-password')).toBe('/auth/reset-password')
    expect(safeNextPath('/profile/me?tab=posts')).toBe('/profile/me?tab=posts')
  })

  it('falls back to the feed for anything that could leave the site', () => {
    expect(safeNextPath(null)).toBe('/feed')
    expect(safeNextPath('')).toBe('/feed')
    expect(safeNextPath('https://evil.test')).toBe('/feed')
    expect(safeNextPath('//evil.test')).toBe('/feed')
    expect(safeNextPath('/\\evil.test')).toBe('/feed')
    expect(safeNextPath('/feed\n')).toBe('/feed')
  })
})

describe('auth email links', () => {
  it('prefers a configured site URL and trims its trailing slash', () => {
    expect(authRedirectOrigin('https://preview.vercel.app', 'https://zoviq.app/')).toBe('https://zoviq.app')
    expect(authRedirectOrigin('https://preview.vercel.app', '')).toBe('https://preview.vercel.app')
    expect(authRedirectOrigin('https://preview.vercel.app')).toBe('https://preview.vercel.app')
  })

  it('routes every email through the callback with an encoded next path', () => {
    expect(authCallbackUrl('https://zoviq.app', '/auth/reset-password'))
      .toBe('https://zoviq.app/auth/callback?next=%2Fauth%2Freset-password')
    expect(authCallbackUrl('https://zoviq.app', 'https://evil.test'))
      .toBe('https://zoviq.app/auth/callback?next=%2Ffeed')
  })

  it('only accepts known email link types', () => {
    expect(parseEmailLinkType('recovery')).toBe('recovery')
    expect(parseEmailLinkType('signup')).toBe('signup')
    expect(parseEmailLinkType('sms')).toBeNull()
    expect(parseEmailLinkType(null)).toBeNull()
  })
})

describe('friendlyAuthError', () => {
  it('explains rate limits instead of showing the raw message', () => {
    expect(friendlyAuthError('email rate limit exceeded')).toMatch(/wait a few minutes/)
  })

  it('explains failed sends', () => {
    expect(friendlyAuthError('Error sending recovery email')).toMatch(/could not send the email/)
  })

  it('explains expired and cross-browser links', () => {
    expect(friendlyAuthError('Email link is invalid or has expired')).toMatch(/request a new one/)
    expect(friendlyAuthError('invalid request: both auth code and code verifier should be non-empty')).toMatch(/same browser/)
  })

  it('passes other messages through', () => {
    expect(friendlyAuthError('Invalid login credentials')).toBe('Invalid login credentials')
    expect(friendlyAuthError('')).toMatch(/try again/)
  })
})
